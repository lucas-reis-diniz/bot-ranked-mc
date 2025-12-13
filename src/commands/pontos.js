const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, registerPlayer } = require('../database');
const config = require('../config.json');

// Função para verificar se tem cargo autorizado
function hasAuthorizedRole(member) {
    return member.roles.cache.some(
        role => role.name === 'Inthegrante' || role.name === 'Ahdmin'
    );
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pontos')
        .setDescription('📊 Mostra os pontos e estatísticas de um jogador')
        .addUserOption(option =>
            option
                .setName('jogador')
                .setDescription('Jogador para consultar (deixe vazio para ver seus pontos)')
                .setRequired(false)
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

        const targetUser = interaction.options.getUser('jogador') || interaction.user;
        
        // Busca o jogador no banco
        let player = await getPlayer(targetUser.id);
        
        // Se não existir, registra automaticamente
        if (!player) {
            await registerPlayer(targetUser.id, targetUser.username);
            player = await getPlayer(targetUser.id);
        }

        // Calcula o win rate
        const totalPartidas = player.vitorias + player.derrotas;
        const winRate = totalPartidas > 0 
            ? ((player.vitorias / totalPartidas) * 100).toFixed(1) 
            : '0.0';

        // Define a cor baseada nos pontos
        let embedColor = config.colors.primary;
        if (player.points >= 100) embedColor = '#ffd700'; // Ouro
        else if (player.points >= 50) embedColor = '#c0c0c0'; // Prata
        else if (player.points >= 25) embedColor = '#cd7f32'; // Bronze

        // Define o rank baseado nos pontos
        let rank = '🆕 Novato';
        if (player.points >= 200) rank = '👑 Lendário';
        else if (player.points >= 150) rank = '💎 Diamante';
        else if (player.points >= 100) rank = '🥇 Ouro';
        else if (player.points >= 50) rank = '🥈 Prata';
        else if (player.points >= 25) rank = '🥉 Bronze';
        else if (player.points >= 10) rank = '⚔️ Iniciante';

        const embed = new EmbedBuilder()
            .setColor(embedColor)
            .setTitle(`📊 Estatísticas de ${targetUser.username}`)
            .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
            .addFields(
                { name: '🎖️ Rank', value: rank, inline: true },
                { name: '🏆 Pontos', value: `**${player.points}**`, inline: true },
                { name: '\u200B', value: '\u200B', inline: true },
                { name: '✅ Vitórias', value: `${player.vitorias}`, inline: true },
                { name: '❌ Derrotas', value: `${player.derrotas}`, inline: true },
                { name: '📈 Win Rate', value: `${winRate}%`, inline: true },
                { name: '🛏️ Camas Quebradas', value: `${player.camas_quebradas}`, inline: true },
                { name: '🎮 Partidas', value: `${totalPartidas}`, inline: true }
            )
            .setFooter({ text: 'Ranked BedWars' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    }
};
