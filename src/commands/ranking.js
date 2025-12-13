const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getRanking } = require('../database');
const config = require('../config.json');

// Função para verificar se tem cargo autorizado
function hasAuthorizedRole(member) {
    return member.roles.cache.some(
        role => role.name === 'Inthegrante' || role.name === 'Ahdmin'
    );
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ranking')
        .setDescription('🔝 Mostra o ranking dos melhores jogadores')
        .addIntegerOption(option =>
            option
                .setName('quantidade')
                .setDescription('Quantidade de jogadores no ranking (máx. 25)')
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(25)
        ),

    async execute(interaction) {
        // Verifica se tem cargo autorizado
        if (!hasAuthorizedRole(interaction.member)) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Sem Permissão')
                .setDescription('Você precisa ter o cargo **Inthegrante** ou **Ahdmin** para usar este comando!')
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        const quantidade = interaction.options.getInteger('quantidade') || 10;
        
        const players = await getRanking(quantidade);

        if (players.length === 0) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.warning)
                .setTitle('📊 Ranking BedWars')
                .setDescription('Nenhum jogador registrado ainda!\nUse `/registrar` para começar.')
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed] });
        }

        // Emojis para os primeiros lugares
        const medalhas = ['🥇', '🥈', '🥉'];
        
        // Monta a lista do ranking
        const rankingList = players.map((player, index) => {
            const posicao = index < 3 ? medalhas[index] : `**${index + 1}.**`;
            const winRate = player.vitorias + player.derrotas > 0
                ? ((player.vitorias / (player.vitorias + player.derrotas)) * 100).toFixed(1)
                : '0.0';
            
            return `${posicao} **${player.username}** — \`${player.points} pts\` | ${player.vitorias}V/${player.derrotas}D (${winRate}%)`;
        }).join('\n');

        // Estatísticas gerais
        const totalPontos = players.reduce((sum, p) => sum + p.points, 0);
        const totalVitorias = players.reduce((sum, p) => sum + p.vitorias, 0);
        const totalDerrotas = players.reduce((sum, p) => sum + p.derrotas, 0);

        const embed = new EmbedBuilder()
            .setColor(config.colors.bedwars)
            .setTitle('🏆 Ranking BedWars')
            .setDescription(rankingList)
            .addFields(
                {
                    name: '📊 Estatísticas Gerais',
                    value: [
                        `👥 **Jogadores:** ${players.length}`,
                        `🏆 **Total de Pontos:** ${totalPontos}`,
                        `🎮 **Partidas Jogadas:** ${totalVitorias + totalDerrotas}`
                    ].join('\n'),
                    inline: false
                }
            )
            .setFooter({ text: `Top ${players.length} • Ranked BedWars` })
            .setTimestamp();

        // Adiciona o líder como thumbnail se houver
        if (players.length > 0) {
            try {
                const lider = await interaction.client.users.fetch(players[0].id);
                embed.setThumbnail(lider.displayAvatarURL({ dynamic: true }));
            } catch (err) {
                // Usuário não encontrado, continua sem thumbnail
            }
        }

        await interaction.reply({ embeds: [embed] });
    }
};
