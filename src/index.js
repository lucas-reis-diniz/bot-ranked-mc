/**
 * ╔═══════════════════════════════════════════════════════════════╗
 * ║                    BOT RANKED BEDWARS                         ║
 * ║         Sistema de Ranking e Matchmaking para Discord         ║
 * ╚═══════════════════════════════════════════════════════════════╝
 */

const { Client, GatewayIntentBits, Collection, REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('./config.json');

// Cria o cliente do Discord com as intents necessárias
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// Coleção para armazenar os comandos
client.commands = new Collection();

/**
 * Carrega todos os comandos da pasta /commands
 */
async function loadCommands() {
    const commandsPath = path.join(__dirname, 'commands');
    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

    const commands = [];

    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);

        if ('data' in command && 'execute' in command) {
            client.commands.set(command.data.name, command);
            commands.push(command.data.toJSON());
            console.log(`✅ Comando carregado: /${command.data.name}`);
        } else {
            console.log(`⚠️ Comando inválido: ${file}`);
        }
    }

    return commands;
}

/**
 * Carrega todos os eventos da pasta /events
 */
async function loadEvents() {
    const eventsPath = path.join(__dirname, 'events');
    const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));

    for (const file of eventFiles) {
        const filePath = path.join(eventsPath, file);
        const event = require(filePath);

        if (event.once) {
            client.once(event.name, (...args) => event.execute(...args));
        } else {
            client.on(event.name, (...args) => event.execute(...args));
        }

        console.log(`✅ Evento carregado: ${event.name}`);
    }
}

/**
 * Registra os slash commands no Discord
 */
async function registerCommands(commands) {
    const rest = new REST({ version: '10' }).setToken(config.token);

    try {
        console.log('🔄 Registrando slash commands...');

        // Registra comandos no servidor específico (mais rápido para desenvolvimento)
        if (config.guildId) {
            await rest.put(
                Routes.applicationGuildCommands(config.clientId, config.guildId),
                { body: commands }
            );
            console.log(`✅ ${commands.length} comandos registrados no servidor!`);
        } else {
            // Registra comandos globalmente (pode levar até 1 hora)
            await rest.put(
                Routes.applicationCommands(config.clientId),
                { body: commands }
            );
            console.log(`✅ ${commands.length} comandos registrados globalmente!`);
        }
    } catch (error) {
        console.error('❌ Erro ao registrar comandos:', error);
    }
}

/**
 * Função principal para iniciar o bot
 */
async function main() {
    console.log('═══════════════════════════════════════');
    console.log('🚀 Iniciando Bot Ranked BedWars...');
    console.log('═══════════════════════════════════════');

    // Carrega comandos e eventos
    const commands = await loadCommands();
    await loadEvents();

    // Registra os comandos no Discord
    await registerCommands(commands);

    // Conecta o bot ao Discord
    try {
        await client.login(config.token);
    } catch (error) {
        console.error('❌ Erro ao conectar ao Discord:', error.message);
        console.log('');
        console.log('⚠️ Verifique se o token está correto no arquivo config.json');
        process.exit(1);
    }
}

// Tratamento de erros não capturados
process.on('unhandledRejection', error => {
    console.error('❌ Erro não tratado:', error);
});

process.on('uncaughtException', error => {
    console.error('❌ Exceção não capturada:', error);
});

// Inicia o bot
main();


