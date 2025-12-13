const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { registerPlayer, getPlayer } = require('../database');
const config = require('../config.json');

// Função para verificar se tem cargo autorizado
function hasAuthorizedRole(member) {
    return member.roles.cache.some(
        role => role.name === 'Inthegrante' || role.name === 'Ahdmin'
    );
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('registrar')
        .setDescription('📝 Registra um jogador no sistema de Ranked BedWars')
        .addUserOption(option =>
            option
                .setName('jogador')
                .setDescription('Jogador a ser registrado (deixe vazio para registrar você mesmo)')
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
        
        // Verifica se o jogador já existe
        const existingPlayer = await getPlayer(targetUser.id);
        
        if (existingPlayer) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.warning)
                .setTitle('⚠️ Jogador Já Registrado')
                .setDescription(`**${targetUser.username}** já está registrado no sistema!`)
                .addFields(
                    { name: '🏆 Pontos', value: `${existingPlayer.points}`, inline: true },
                    { name: '✅ Vitórias', value: `${existingPlayer.vitorias}`, inline: true },
                    { name: '❌ Derrotas', value: `${existingPlayer.derrotas}`, inline: true }
                )
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed] });
        }

        // Registra o jogador
        await registerPlayer(targetUser.id, targetUser.username);

        const embed = new EmbedBuilder()
            .setColor(config.colors.success)
            .setTitle('✅ Jogador Registrado!')
            .setDescription(`**${targetUser.username}** foi registrado com sucesso no sistema de Ranked BedWars!`)
            .addFields(
                { name: '🏆 Pontos Iniciais', value: '0', inline: true },
                { name: '📊 Status', value: 'Pronto para jogar!', inline: true }
            )
            .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
            .setFooter({ text: 'Entre no canal CENTRAL para participar das partidas!' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    }
};
