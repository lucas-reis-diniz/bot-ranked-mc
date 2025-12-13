const { Events, ChannelType } = require('discord.js');

// Importa os canais temporários do comando start
const startCommand = require('../commands/start');
const temporaryChannels = startCommand.temporaryChannels;
const activeMatches = startCommand.activeMatches;

module.exports = {
    name: Events.VoiceStateUpdate,

    async execute(oldState, newState) {
        // Apenas limpa canais temporários vazios
        // A criação de partidas é feita pelo comando /start
        await cleanupEmptyChannels(newState.guild);
    }
};

/**
 * Limpa canais temporários vazios
 */
async function cleanupEmptyChannels(guild) {
    for (const [channelId, matchId] of temporaryChannels.entries()) {
        // Ignora entradas de metadados
        if (channelId.startsWith('cat_') || channelId.startsWith('chat_')) continue;

        const channel = guild.channels.cache.get(channelId);
        
        if (!channel) {
            temporaryChannels.delete(channelId);
            continue;
        }

        // Se for canal de voz e estiver vazio, deleta
        if (channel.type === ChannelType.GuildVoice && channel.members.size === 0) {
            try {
                await channel.delete('Canal temporário vazio');
                temporaryChannels.delete(channelId);
                console.log(`🗑️ Canal de voz deletado: ${channel.name}`);

                // Verifica se podemos limpar a partida inteira
                await checkAndCleanupMatch(guild, matchId);
            } catch (error) {
                console.error('❌ Erro ao limpar canal de voz:', error.message);
            }
        }
    }
}

/**
 * Verifica se ambos os canais de voz estão vazios e limpa a partida
 */
async function checkAndCleanupMatch(guild, matchId) {
    const match = activeMatches.get(matchId);
    if (!match) return;

    const time1Channel = guild.channels.cache.get(match.channels.time1);
    const time2Channel = guild.channels.cache.get(match.channels.time2);

    // Se ambos os canais de voz não existem ou estão vazios
    const time1Empty = !time1Channel || time1Channel.members.size === 0;
    const time2Empty = !time2Channel || time2Channel.members.size === 0;

    if (time1Empty && time2Empty) {
        try {
            // Deleta o canal de chat
            const chatChannel = guild.channels.cache.get(match.channels.chat);
            if (chatChannel) {
                await chatChannel.delete('Partida finalizada');
                temporaryChannels.delete(chatChannel.id);
                temporaryChannels.delete(`chat_${matchId}`);
                console.log(`🗑️ Canal de chat deletado: ${chatChannel.name}`);
            }

            // Deleta a categoria
            const category = guild.channels.cache.get(match.channels.category);
            if (category && category.children.cache.size === 0) {
                await category.delete('Partida finalizada');
                temporaryChannels.delete(`cat_${matchId}`);
                console.log(`🗑️ Categoria deletada: ${category.name}`);
            }

            // Remove a partida ativa
            activeMatches.delete(matchId);
            console.log(`✅ Partida #${matchId.toString().slice(-4)} limpa completamente`);
        } catch (error) {
            console.error('❌ Erro ao limpar partida:', error.message);
        }
    }
}
