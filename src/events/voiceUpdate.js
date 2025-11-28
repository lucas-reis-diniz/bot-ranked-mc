const { Events, EmbedBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const { getPlayersByIds, registerPlayer, ensurePlayersRegistered } = require('../database');
const config = require('../config.json');

// Armazena os canais temporários criados
const temporaryChannels = new Map();

// Armazena os times formados
const activeMatches = new Map();

// Cooldown para evitar múltiplas triggers
let processingQueue = false;

module.exports = {
    name: Events.VoiceStateUpdate,
    temporaryChannels,
    activeMatches,

    async execute(oldState, newState) {
        const client = newState.client;
        
        // Busca o canal de FILA
        const filaChannel = newState.guild.channels.cache.find(
            channel => channel.name.toUpperCase() === config.filaChannelName.toUpperCase() && 
                       channel.type === ChannelType.GuildVoice
        );

        if (!filaChannel) return;

        // Verifica se alguém entrou ou saiu do canal de FILA
        const enteredFila = newState.channelId === filaChannel.id;
        const leftFila = oldState.channelId === filaChannel.id;

        if (!enteredFila && !leftFila) return;

        // Verifica se há exatamente 8 jogadores na fila
        const membersInFila = filaChannel.members;
        
        console.log(`📊 Jogadores na FILA: ${membersInFila.size}`);

        if (membersInFila.size === 8 && !processingQueue) {
            processingQueue = true;
            
            try {
                await processQueue(filaChannel, client);
            } catch (error) {
                console.error('❌ Erro ao processar fila:', error);
            } finally {
                processingQueue = false;
            }
        }

        // Limpa canais temporários vazios
        await cleanupEmptyChannels(newState.guild);
    }
};

/**
 * Processa a fila quando há 8 jogadores
 */
async function processQueue(filaChannel, client) {
    console.log('🎮 Processando fila com 8 jogadores...');

    const members = Array.from(filaChannel.members.values());
    const guild = filaChannel.guild;

    // Registra todos os jogadores que não estão no banco
    await ensurePlayersRegistered(members);

    // Busca os dados dos jogadores ordenados por pontuação
    const playerIds = members.map(m => m.id);
    const playersData = await getPlayersByIds(playerIds);

    // Cria um mapa para acesso rápido
    const playerMap = new Map(playersData.map(p => [p.id, p]));

    // Ordena os membros por pontuação (maior para menor)
    const sortedMembers = members.sort((a, b) => {
        const pointsA = playerMap.get(a.id)?.points || 0;
        const pointsB = playerMap.get(b.id)?.points || 0;
        return pointsB - pointsA;
    });

    // Distribui os jogadores nos times de forma balanceada
    // Jogador 1 → Time1, Jogador 2 → Time2, Jogador 3 → Time2, Jogador 4 → Time1...
    const time1 = [];
    const time2 = [];

    sortedMembers.forEach((member, index) => {
        // Padrão snake draft: 0→T1, 1→T2, 2→T2, 3→T1, 4→T1, 5→T2, 6→T2, 7→T1
        const pattern = [0, 1, 1, 0, 0, 1, 1, 0];
        if (pattern[index] === 0) {
            time1.push(member);
        } else {
            time2.push(member);
        }
    });

    // Cria categoria temporária
    const matchId = Date.now();
    
    let category;
    try {
        category = await guild.channels.create({
            name: `🎮 Partida #${matchId.toString().slice(-4)}`,
            type: ChannelType.GuildCategory,
            permissionOverwrites: [
                {
                    id: guild.id,
                    allow: [PermissionFlagsBits.ViewChannel]
                }
            ]
        });
        temporaryChannels.set(`cat_${matchId}`, category.id);
    } catch (error) {
        console.error('❌ Erro ao criar categoria:', error);
    }

    // Cria os canais de voz para os times
    const time1Channel = await guild.channels.create({
        name: '🔵 Time 1',
        type: ChannelType.GuildVoice,
        parent: category?.id,
        userLimit: 4
    });

    const time2Channel = await guild.channels.create({
        name: '🔴 Time 2',
        type: ChannelType.GuildVoice,
        parent: category?.id,
        userLimit: 4
    });

    // Registra os canais como temporários
    temporaryChannels.set(time1Channel.id, matchId);
    temporaryChannels.set(time2Channel.id, matchId);

    // Move os jogadores para seus respectivos times
    const movePromises = [];

    for (const member of time1) {
        movePromises.push(
            member.voice.setChannel(time1Channel).catch(err => 
                console.error(`❌ Erro ao mover ${member.user.username}:`, err.message)
            )
        );
    }

    for (const member of time2) {
        movePromises.push(
            member.voice.setChannel(time2Channel).catch(err => 
                console.error(`❌ Erro ao mover ${member.user.username}:`, err.message)
            )
        );
    }

    await Promise.all(movePromises);

    // Define os capitães (maior pontuação de cada time)
    const capitaoTime1 = time1[0];
    const capitaoTime2 = time2[0];

    // Armazena informações da partida
    activeMatches.set(matchId, {
        time1: time1.map(m => ({ id: m.id, username: m.user.username })),
        time2: time2.map(m => ({ id: m.id, username: m.user.username })),
        capitaoTime1: capitaoTime1.id,
        capitaoTime2: capitaoTime2.id,
        channels: {
            time1: time1Channel.id,
            time2: time2Channel.id,
            category: category?.id
        },
        createdAt: new Date()
    });

    // Busca um canal de texto para enviar o embed
    const textChannel = guild.channels.cache.find(
        channel => channel.type === ChannelType.GuildText && 
                   channel.permissionsFor(guild.members.me).has(PermissionFlagsBits.SendMessages)
    );

    if (textChannel) {
        // Cria embed com informações dos times
        const embed = new EmbedBuilder()
            .setColor(config.colors.bedwars)
            .setTitle('🎮 PARTIDA FORMADA!')
            .setDescription('Os times foram balanceados automaticamente baseado na pontuação dos jogadores.')
            .addFields(
                {
                    name: '🔵 TIME 1',
                    value: time1.map((m, i) => {
                        const points = playerMap.get(m.id)?.points || 0;
                        const isCaptain = i === 0 ? ' 👑' : '';
                        return `${m.user}${isCaptain} — \`${points} pts\``;
                    }).join('\n'),
                    inline: true
                },
                {
                    name: '🔴 TIME 2',
                    value: time2.map((m, i) => {
                        const points = playerMap.get(m.id)?.points || 0;
                        const isCaptain = i === 0 ? ' 👑' : '';
                        return `${m.user}${isCaptain} — \`${points} pts\``;
                    }).join('\n'),
                    inline: true
                },
                {
                    name: '👑 Capitães',
                    value: `🔵 ${capitaoTime1.user}\n🔴 ${capitaoTime2.user}`,
                    inline: false
                }
            )
            .setFooter({ text: `Partida #${matchId.toString().slice(-4)} • Use /resultado para registrar o vencedor` })
            .setTimestamp();

        await textChannel.send({ embeds: [embed] });
    }

    console.log('✅ Partida criada com sucesso!');
    console.log(`   Time 1: ${time1.map(m => m.user.username).join(', ')}`);
    console.log(`   Time 2: ${time2.map(m => m.user.username).join(', ')}`);
}

/**
 * Limpa canais temporários vazios
 */
async function cleanupEmptyChannels(guild) {
    for (const [channelId, matchId] of temporaryChannels.entries()) {
        if (channelId.startsWith('cat_')) continue;

        const channel = guild.channels.cache.get(channelId);
        
        if (!channel) {
            temporaryChannels.delete(channelId);
            continue;
        }

        // Se o canal de voz está vazio há mais de 5 minutos, deleta
        if (channel.members.size === 0) {
            try {
                // Busca a categoria associada
                const categoryId = temporaryChannels.get(`cat_${matchId}`);
                const category = guild.channels.cache.get(categoryId);

                await channel.delete('Canal temporário vazio');
                temporaryChannels.delete(channelId);
                
                console.log(`🗑️ Canal temporário deletado: ${channel.name}`);

                // Verifica se a categoria está vazia e pode ser deletada
                if (category && category.children.cache.size === 0) {
                    await category.delete('Categoria temporária vazia');
                    temporaryChannels.delete(`cat_${matchId}`);
                    activeMatches.delete(matchId);
                    console.log(`🗑️ Categoria temporária deletada: ${category.name}`);
                }
            } catch (error) {
                console.error('❌ Erro ao limpar canal:', error.message);
            }
        }
    }
}

