const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { resetAllPoints } = require('../database');
const config = require('../config.json');

// Função para verificar se tem cargo Ahdmin
function hasAdminRole(member) {
    return member.roles.cache.some(role => role.name === 'Ahdmin');
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reset')
        .setDescription('🧹 Reseta todos os pontos e estatísticas do servidor'),

    async execute(interaction) {
        // Verifica se tem cargo Ahdmin
        if (!hasAdminRole(interaction.member)) {
            const embed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('❌ Sem Permissão')
                .setDescription('Apenas membros com o cargo **Ahdmin** podem resetar o ranking!')
                .setTimestamp();
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        // Cria botões de confirmação
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('reset_confirm')
                    .setLabel('✅ Confirmar Reset')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId('reset_cancel')
                    .setLabel('❌ Cancelar')
                    .setStyle(ButtonStyle.Secondary)
            );

        const embed = new EmbedBuilder()
            .setColor(config.colors.warning)
            .setTitle('⚠️ Confirmação de Reset')
            .setDescription([
                '**Você está prestes a resetar TODOS os dados do ranking!**',
                '',
                'Isso irá:',
                '• Zerar todos os pontos',
                '• Zerar todas as vitórias e derrotas',
                '• Zerar contagem de camas quebradas',
                '',
                '**Esta ação é IRREVERSÍVEL!**'
            ].join('\n'))
            .setTimestamp();

        const response = await interaction.reply({
            embeds: [embed],
            components: [row],
            ephemeral: true
        });

        // Aguarda a resposta do usuário
        try {
            const confirmation = await response.awaitMessageComponent({
                filter: i => i.user.id === interaction.user.id,
                time: 30000
            });

            if (confirmation.customId === 'reset_confirm') {
                const resetCount = await resetAllPoints();

                const successEmbed = new EmbedBuilder()
                    .setColor(config.colors.success)
                    .setTitle('✅ Reset Concluído!')
                    .setDescription([
                        `**${resetCount}** jogadores tiveram seus dados resetados.`,
                        '',
                        'O ranking foi zerado com sucesso!'
                    ].join('\n'))
                    .setFooter({ text: `Reset realizado por ${interaction.user.username}` })
                    .setTimestamp();

                await confirmation.update({
                    embeds: [successEmbed],
                    components: []
                });

                // Envia mensagem pública sobre o reset
                const publicEmbed = new EmbedBuilder()
                    .setColor(config.colors.bedwars)
                    .setTitle('🔄 Ranking Resetado!')
                    .setDescription('O ranking foi resetado por um administrador. Todos os pontos foram zerados!')
                    .setTimestamp();

                await interaction.channel.send({ embeds: [publicEmbed] });

            } else {
                const cancelEmbed = new EmbedBuilder()
                    .setColor(config.colors.primary)
                    .setTitle('❌ Reset Cancelado')
                    .setDescription('A operação de reset foi cancelada.')
                    .setTimestamp();

                await confirmation.update({
                    embeds: [cancelEmbed],
                    components: []
                });
            }
        } catch (err) {
            const timeoutEmbed = new EmbedBuilder()
                .setColor(config.colors.error)
                .setTitle('⏰ Tempo Esgotado')
                .setDescription('Você não respondeu a tempo. O reset foi cancelado.')
                .setTimestamp();

            await interaction.editReply({
                embeds: [timeoutEmbed],
                components: []
            });
        }
    }
};
