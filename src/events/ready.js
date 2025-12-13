const { Events, ActivityType } = require('discord.js');
const { initDatabase } = require('../database');

module.exports = {
    name: Events.ClientReady,
    once: true,
    
    async execute(client) {
        console.log('═══════════════════════════════════════');
        console.log('🎮 BOT RANKED BEDWARS');
        console.log('═══════════════════════════════════════');
        console.log(`✅ Logado como: ${client.user.tag}`);
        console.log(`📊 Servidores: ${client.guilds.cache.size}`);
        console.log(`👥 Usuários: ${client.users.cache.size}`);
        console.log('═══════════════════════════════════════');

        // Inicializa o banco de dados
        await initDatabase();

        // Define o status do bot
        client.user.setActivity('Ranked BedWars 🛏️', { 
            type: ActivityType.Playing 
        });

        // Define o status como online
        client.user.setStatus('online');

        console.log('🚀 Bot está pronto e operacional!');
        console.log('═══════════════════════════════════════');
    }
};








