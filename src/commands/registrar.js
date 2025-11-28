const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { registerPlayer, getPlayer } = require('../database');
const config = require('../config.json');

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
            .setFooter({ text: 'Entre no canal FILA para participar das partidas!' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    }
};

