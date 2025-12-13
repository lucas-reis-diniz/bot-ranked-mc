const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { updatePoints, addVitoria, addDerrota, getPlayer, registerPlayer } = require('../database');
const config = require('../config.json');

// Importa as partidas ativas do comando start
const startCommand = require('./start');
const activeMatches = startCommand.activeMatches;

// Função para verificar se tem cargo Ahdmin
function hasAdminRole(member) {
    return member.roles.cache.some(role => role.name === 'Ahdmin');
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('resultado')
        .setDescription('🏆 Registra o resultado da partida (use no canal da partida)')
        .addIntegerOption(option =>
            option
                .setName('time_vencedor')
                .setDescription('Número do time vencedor (1 ou 2)')
                .setRequired(true)
                .addChoices(
                    { name: 'Time 1', value: 1 },
                    { name: 'Time 2', value: 2 }
                )
        )
        .addUserOption(option =>
            option
                .setName('quebrou_cama_1')
                .setDescription('Primeiro jogador que quebrou uma cama')
                .setRequired(false)
        )
        .addUserOption(option =>
            option
                .setName('quebrou_cama_2')
                .setDescription('Segundo jogador que quebrou uma cama (se houver)')
                .setRequired(false)
        )
        .addUserOption(option =>
            option
                .setName('quebrou_cama_3')
                .setDescription('Terceiro jogador que quebrou uma cama (se houver)')
                .setRequired(false)
        )
        .addUserOption(option =>
            option
                .setName('quebrou_cama_4')
                .setDescription('Quarto jogador que quebrou uma cama (se houver)')
                .setRequired(false)
        ),

    async execute(interaction) {
        // Verifica se tem cargo Ahdmin
        if (!hasAdminRole(interaction.member)) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Sem Permissão')
                .setDescription('Apenas membros com o cargo **Ahdmin** podem registrar resultados!')
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        // Pega o nome do canal para identificar a partida
        const channelName = interaction.channel.name;
        
        // Verifica se o canal é um canal de partida (formato: XXXX-chat)
        const matchIdMatch = channelName.match(/^(\d{4})-chat$/);
        
        if (!matchIdMatch) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Canal Inválido')
                .setDescription('Este comando deve ser usado no **canal de chat da partida**!\n\nExemplo: `1234-chat`')
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        const matchIdShort = matchIdMatch[1];

        // Busca a partida ativa pelo ID do canal
        let matchData = null;
        let matchId = null;

        for (const [id, match] of activeMatches.entries()) {
            if (match.channels.chat === interaction.channel.id) {
                matchData = match;
                matchId = id;
                break;
            }
        }

        if (!matchData) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Partida Não Encontrada')
                .setDescription('Não foi possível encontrar os dados desta partida.\n\nA partida pode já ter sido finalizada ou o bot foi reiniciado.')
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        const timeVencedor = interaction.options.getInteger('time_vencedor');

        // Coleta todos os jogadores que quebraram camas
        const quebrouCamaPlayers = [];
        for (let i = 1; i <= 4; i++) {
            const player = interaction.options.getUser(`quebrou_cama_${i}`);
            if (player) {
                quebrouCamaPlayers.push(player.id);
            }
        }

        // Identifica os times
        const time1 = matchData.time1; // Array de { id, username }
        const time2 = matchData.time2;

        const vencedores = timeVencedor === 1 ? time1 : time2;
        const perdedores = timeVencedor === 1 ? time2 : time1;

        // Verifica se os jogadores que quebraram cama estão na partida
        const todosJogadores = [...time1, ...time2].map(p => p.id);
        for (const playerId of quebrouCamaPlayers) {
            if (!todosJogadores.includes(playerId)) {
                const embed = new EmbedBuilder()
                    .setColor(config.colors.error)
                    .setTitle('❌ Jogador Inválido')
                    .setDescription(`<@${playerId}> não está participando desta partida!`)
                    .setTimestamp();
                
                return interaction.reply({ embeds: [embed], ephemeral: true });
            }
        }

        await interaction.deferReply();

        const pontosVencedores = [];
        const pontosPerdedores = [];

        // Processa o time vencedor
        for (const player of vencedores) {
            await registerPlayer(player.id, player.username);
            
            let pontosGanhos = config.points.vitoria;
            const quebrouCama = quebrouCamaPlayers.includes(player.id);
            
            if (quebrouCama) {
                pontosGanhos += config.points.quebrouCama;
            }
            
            await updatePoints(player.id, pontosGanhos);
            await addVitoria(player.id, quebrouCama);
            
            const playerData = await getPlayer(player.id);
            pontosVencedores.push({
                id: player.id,
                username: player.username,
                pontos: pontosGanhos,
                quebrouCama,
                total: playerData.points
            });
        }

        // Processa o time perdedor
        for (const player of perdedores) {
            await registerPlayer(player.id, player.username);
            
            const quebrouCama = quebrouCamaPlayers.includes(player.id);
            let pontosAlterados = config.points.derrota;
            
            // Se quebrou cama, ganha bônus mesmo perdendo
            if (quebrouCama) {
                pontosAlterados += config.points.quebrouCama;
            }
            
            await updatePoints(player.id, pontosAlterados);
            await addDerrota(player.id, quebrouCama);
            
            const playerData = await getPlayer(player.id);
            pontosPerdedores.push({
                id: player.id,
                username: player.username,
                pontos: pontosAlterados,
                quebrouCama,
                total: playerData.points
            });
        }

        // Cria o embed de resultado
        const embed = new EmbedBuilder()
            .setColor(config.colors.bedwars)
            .setTitle(`🏆 Resultado da Partida #${matchIdShort}`)
            .setDescription(`**Time ${timeVencedor}** venceu a partida!`)
            .addFields(
                {
                    name: `✅ Time ${timeVencedor} - VITÓRIA`,
                    value: pontosVencedores.map(p => {
                        const bonus = p.quebrouCama ? ` 🛏️` : '';
                        const sinal = p.pontos >= 0 ? '+' : '';
                        return `<@${p.id}>${bonus} → **${sinal}${p.pontos}** pts (Total: ${p.total})`;
                    }).join('\n'),
                    inline: false
                },
                {
                    name: `❌ Time ${timeVencedor === 1 ? 2 : 1} - DERROTA`,
                    value: pontosPerdedores.map(p => {
                        const bonus = p.quebrouCama ? ` 🛏️` : '';
                        const sinal = p.pontos >= 0 ? '+' : '';
                        return `<@${p.id}>${bonus} → **${sinal}${p.pontos}** pts (Total: ${p.total})`;
                    }).join('\n'),
                    inline: false
                }
            );

        // Adiciona info sobre quem quebrou camas
        if (quebrouCamaPlayers.length > 0) {
            embed.addFields({
                name: '🛏️ Quebraram Camas (+15 pts cada)',
                value: quebrouCamaPlayers.map(id => `<@${id}>`).join(', '),
                inline: false
            });
        }

        embed.addFields({
            name: '📊 Sistema de Pontos',
            value: `Vitória: **+${config.points.vitoria}** | Derrota: **${config.points.derrota}** | Quebrar Cama: **+${config.points.quebrouCama}**`,
            inline: false
        });

        embed.setFooter({ text: `Registrado por ${interaction.user.username}` })
            .setTimestamp();

        await interaction.editReply({ embeds: [embed] });

        // Remove a partida das ativas (opcional - mantém para histórico)
        // activeMatches.delete(matchId);

        console.log(`✅ Resultado registrado para partida #${matchIdShort}`);
        console.log(`   Vencedor: Time ${timeVencedor}`);
        console.log(`   Quebraram cama: ${quebrouCamaPlayers.length} jogadores`);
    }
};
