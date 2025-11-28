const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { updatePoints, addVitoria, addDerrota, getPlayer, registerPlayer } = require('../database');
const config = require('../config.json');

// Armazena os times ativos das partidas
const activeMatches = new Map();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('resultado')
        .setDescription('🏆 Registra o resultado de uma partida')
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
                .setName('quebrou_cama')
                .setDescription('Jogador que quebrou a cama')
                .setRequired(true)
        )
        .addUserOption(option =>
            option
                .setName('time1_p1')
                .setDescription('Time 1 - Jogador 1')
                .setRequired(true)
        )
        .addUserOption(option =>
            option
                .setName('time1_p2')
                .setDescription('Time 1 - Jogador 2')
                .setRequired(true)
        )
        .addUserOption(option =>
            option
                .setName('time1_p3')
                .setDescription('Time 1 - Jogador 3')
                .setRequired(true)
        )
        .addUserOption(option =>
            option
                .setName('time1_p4')
                .setDescription('Time 1 - Jogador 4')
                .setRequired(true)
        )
        .addUserOption(option =>
            option
                .setName('time2_p1')
                .setDescription('Time 2 - Jogador 1')
                .setRequired(true)
        )
        .addUserOption(option =>
            option
                .setName('time2_p2')
                .setDescription('Time 2 - Jogador 2')
                .setRequired(true)
        )
        .addUserOption(option =>
            option
                .setName('time2_p3')
                .setDescription('Time 2 - Jogador 3')
                .setRequired(true)
        )
        .addUserOption(option =>
            option
                .setName('time2_p4')
                .setDescription('Time 2 - Jogador 4')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    activeMatches,

    async execute(interaction) {
        // Verifica permissão de administrador
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Sem Permissão')
                .setDescription('Apenas administradores podem registrar resultados de partidas!')
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        const timeVencedor = interaction.options.getInteger('time_vencedor');
        const playerQuebrouCama = interaction.options.getUser('quebrou_cama');

        // Coleta os jogadores dos times
        const time1 = [
            interaction.options.getUser('time1_p1'),
            interaction.options.getUser('time1_p2'),
            interaction.options.getUser('time1_p3'),
            interaction.options.getUser('time1_p4')
        ];

        const time2 = [
            interaction.options.getUser('time2_p1'),
            interaction.options.getUser('time2_p2'),
            interaction.options.getUser('time2_p3'),
            interaction.options.getUser('time2_p4')
        ];

        const vencedores = timeVencedor === 1 ? time1 : time2;
        const perdedores = timeVencedor === 1 ? time2 : time1;

        // Verifica se o jogador que quebrou a cama está no time vencedor
        const quebrouCamaNoTimeVencedor = vencedores.some(p => p.id === playerQuebrouCama.id);
        
        if (!quebrouCamaNoTimeVencedor) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Erro')
                .setDescription('O jogador que quebrou a cama deve estar no time vencedor!')
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        await interaction.deferReply();

        const pontosGanhos = [];
        const pontosPerdidos = [];

        // Processa o time vencedor
        for (const player of vencedores) {
            await registerPlayer(player.id, player.username);
            
            let pontosGanhosPlayer = config.points.vitoria;
            const quebrouCama = player.id === playerQuebrouCama.id;
            
            if (quebrouCama) {
                pontosGanhosPlayer += config.points.quebrouCama;
            }
            
            await updatePoints(player.id, pontosGanhosPlayer);
            await addVitoria(player.id, quebrouCama);
            
            const playerData = await getPlayer(player.id);
            pontosGanhos.push({
                user: player,
                pontos: pontosGanhosPlayer,
                quebrouCama,
                total: playerData.points
            });
        }

        // Processa o time perdedor
        for (const player of perdedores) {
            await registerPlayer(player.id, player.username);
            
            await updatePoints(player.id, config.points.derrota);
            await addDerrota(player.id);
            
            const playerData = await getPlayer(player.id);
            pontosPerdidos.push({
                user: player,
                pontos: config.points.derrota,
                total: playerData.points
            });
        }

        // Cria o embed de resultado
        const embed = new EmbedBuilder()
            .setColor(config.colors.bedwars)
            .setTitle('🏆 Resultado da Partida')
            .setDescription(`**Time ${timeVencedor}** venceu a partida!`)
            .addFields(
                {
                    name: `✅ Time ${timeVencedor} - VITÓRIA (+${config.points.vitoria} pts)`,
                    value: pontosGanhos.map(p => {
                        const bonus = p.quebrouCama ? ` 🛏️ (+${config.points.quebrouCama} bônus)` : '';
                        return `${p.user} → **+${p.pontos}** pts${bonus} (Total: ${p.total})`;
                    }).join('\n'),
                    inline: false
                },
                {
                    name: `❌ Time ${timeVencedor === 1 ? 2 : 1} - DERROTA (${config.points.derrota} pts)`,
                    value: pontosPerdidos.map(p => 
                        `${p.user} → **${p.pontos}** pts (Total: ${p.total})`
                    ).join('\n'),
                    inline: false
                },
                {
                    name: '🛏️ Quebrou a Cama',
                    value: `${playerQuebrouCama}`,
                    inline: true
                }
            )
            .setFooter({ text: 'Ranked BedWars • Pontuações atualizadas!' })
            .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
    }
};

