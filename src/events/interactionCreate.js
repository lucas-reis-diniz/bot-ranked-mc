const { Events, EmbedBuilder } = require('discord.js');
const config = require('../config.json');

module.exports = {
    name: Events.InteractionCreate,
    
    async execute(interaction) {
        // Verifica se é um comando slash
        if (!interaction.isChatInputCommand()) return;

        const command = interaction.client.commands.get(interaction.commandName);

        if (!command) {
            console.error(`❌ Comando não encontrado: ${interaction.commandName}`);
            return;
        }

        try {
            await command.execute(interaction);
        } catch (error) {
            console.error(`❌ Erro ao executar comando ${interaction.commandName}:`, error);

            const errorEmbed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Erro ao Executar Comando')
                .setDescription('Ocorreu um erro ao processar seu comando. Por favor, tente novamente.')
                .setTimestamp();

            const replyOptions = { embeds: [errorEmbed], ephemeral: true };

            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(replyOptions);
            } else {
                await interaction.reply(replyOptions);
            }
        }
    }
};








