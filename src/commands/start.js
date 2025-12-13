const { SlashCommandBuilder, EmbedBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const { getPlayersByIds, ensurePlayersRegistered } = require('../database');
const config = require('../config.json');

// Mapas disponíveis para sorteio
const MAPAS = config.mapas || ['🐟 Peixe', '⚔️ Samurai', '🐱 Maneki', '☯️ YinYang'];

// Armazena os canais temporários criados
const temporaryChannels = new Map();

// Armazena os times formados
const activeMatches = new Map();

// Função para verificar se tem cargo Ahdmin
function hasAdminRole(member) {
    return member.roles.cache.some(role => role.name === 'Ahdmin');
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('start')
        .setDescription('🎮 Inicia uma partida com os jogadores na Central'),

    temporaryChannels,
    activeMatches,

    async execute(interaction) {
        // Verifica se tem cargo Ahdmin
        if (!hasAdminRole(interaction.member)) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Sem Permissão')
                .setDescription('Apenas membros com o cargo **Ahdmin** podem iniciar partidas!')
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        // Busca o canal Central
        const centralChannel = interaction.guild.channels.cache.find(
            channel => channel.name.toUpperCase() === config.filaChannelName.toUpperCase() && 
                       channel.type === ChannelType.GuildVoice
        );

        if (!centralChannel) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Canal Não Encontrado')
                .setDescription(`Não foi possível encontrar o canal de voz **${config.filaChannelName}**!`)
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        // Verifica quantos jogadores estão no canal
        const members = Array.from(centralChannel.members.values());

        if (members.length < 8) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.warning)
                .setTitle('⚠️ Jogadores Insuficientes')
                .setDescription(`São necessários **8 jogadores** para iniciar uma partida.\n\nAtualmente na ${config.filaChannelName}: **${members.length}/8**`)
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        if (members.length > 8) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.warning)
                .setTitle('⚠️ Muitos Jogadores')
                .setDescription(`Há **${members.length} jogadores** no canal, mas apenas **8** podem participar.\n\nRemova ${members.length - 8} jogador(es) do canal.`)
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        await interaction.deferReply();

        try {
            await processMatch(interaction, members, centralChannel);
        } catch (error) {
            console.error('❌ Erro ao processar partida:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Erro')
                .setDescription('Ocorreu um erro ao criar a partida. Tente novamente.')
                .setTimestamp();
            
            await interaction.editReply({ embeds: [errorEmbed] });
        }
    }
};

/**
 * Sorteia um mapa aleatório
 */
function sortearMapa() {
    const index = Math.floor(Math.random() * MAPAS.length);
    return MAPAS[index];
}

/**
 * Processa e cria a partida
 */
async function processMatch(interaction, members, centralChannel) {
    const guild = interaction.guild;

    // Registra todos os jogadores que não estão no banco
    await ensurePlayersRegistered(members);

    // Busca os dados dos jogadores ordenados por pontuação
    const playerIds = members.map(m => m.id);
    const playersData = await getPlayersByIds(playerIds);

    // Cria um mapa para acesso rápido
    const playerMap = new Map(playersData.map(p => [p.id, p]));

    // Ordena os membros por pontuação (maior para menor)
    const sortedMembers = [...members].sort((a, b) => {
        const pointsA = playerMap.get(a.id)?.points || 0;
        const pointsB = playerMap.get(b.id)?.points || 0;
        return pointsB - pointsA;
    });

    // Distribui os jogadores nos times de forma balanceada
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

    // Gera ID da partida
    const matchId = Date.now();
    const matchIdShort = matchId.toString().slice(-4);

    // Sorteia o mapa
    const mapaSorteado = sortearMapa();

    // Cria categoria temporária
    let category;
    try {
        category = await guild.channels.create({
            name: `🎮 Partida #${matchIdShort}`,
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
        name: `${matchIdShort}: Time 1`,
        type: ChannelType.GuildVoice,
        parent: category?.id,
        userLimit: 4
    });

    const time2Channel = await guild.channels.create({
        name: `${matchIdShort}: Time 2`,
        type: ChannelType.GuildVoice,
        parent: category?.id,
        userLimit: 4
    });

    // Cria o canal de texto para chat da partida
    const chatChannel = await guild.channels.create({
        name: `${matchIdShort}-chat`,
        type: ChannelType.GuildText,
        parent: category?.id,
        topic: `Chat da Partida #${matchIdShort} | Mapa: ${mapaSorteado}`
    });

    // Registra os canais como temporários
    temporaryChannels.set(time1Channel.id, matchId);
    temporaryChannels.set(time2Channel.id, matchId);
    temporaryChannels.set(chatChannel.id, matchId);
    temporaryChannels.set(`chat_${matchId}`, chatChannel.id);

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
        mapa: mapaSorteado,
        channels: {
            time1: time1Channel.id,
            time2: time2Channel.id,
            chat: chatChannel.id,
            category: category?.id
        },
        createdAt: new Date()
    });

    // Cria as menções dos jogadores
    const time1Mentions = time1.map(m => `<@${m.id}>`).join(' ');
    const time2Mentions = time2.map(m => `<@${m.id}>`).join(' ');
    const allMentions = `${time1Mentions} ${time2Mentions}`;

    // Cria embed com informações dos times
    const embed = new EmbedBuilder()
        .setColor(config.colors.bedwars)
        .setTitle(`🎮 PARTIDA #${matchIdShort} FORMADA!`)
        .setDescription('Os times foram balanceados automaticamente baseado na pontuação dos jogadores.')
        .addFields(
            {
                name: '🗺️ MAPA SORTEADO',
                value: `**${mapaSorteado}**`,
                inline: false
            },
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
        .setFooter({ text: `Iniciado por ${interaction.user.username} • Use /resultado para registrar o vencedor` })
        .setTimestamp();

    // Envia mensagem no canal de chat da partida
    await chatChannel.send({
        content: `${allMentions}\n\n**🎮 A partida vai começar!**`,
        embeds: [embed]
    });

    // Responde no canal onde o comando foi usado
    await interaction.editReply({ embeds: [embed] });

    console.log('✅ Partida iniciada manualmente!');
    console.log(`   ID: #${matchIdShort}`);
    console.log(`   Mapa: ${mapaSorteado}`);
    console.log(`   Iniciado por: ${interaction.user.username}`);
    console.log(`   Time 1: ${time1.map(m => m.user.username).join(', ')}`);
    console.log(`   Time 2: ${time2.map(m => m.user.username).join(', ')}`);
}
