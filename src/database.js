const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Caminho do banco de dados
const dbPath = path.join(__dirname, 'bedwars.db');

// Conexão com o banco de dados
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('❌ Erro ao conectar com o banco de dados:', err.message);
    } else {
        console.log('✅ Conectado ao banco de dados SQLite');
    }
});

// Inicializa a tabela de jogadores
function initDatabase() {
    return new Promise((resolve, reject) => {
        db.run(`
            CREATE TABLE IF NOT EXISTS players (
                id TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                points INTEGER DEFAULT 0,
                vitorias INTEGER DEFAULT 0,
                derrotas INTEGER DEFAULT 0,
                camas_quebradas INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `, (err) => {
            if (err) {
                console.error('❌ Erro ao criar tabela:', err.message);
                reject(err);
            } else {
                console.log('✅ Tabela de jogadores inicializada');
                resolve();
            }
        });
    });
}

// Busca um jogador pelo ID do Discord
function getPlayer(discordId) {
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM players WHERE id = ?', [discordId], (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

// Registra um novo jogador
function registerPlayer(discordId, username) {
    return new Promise((resolve, reject) => {
        db.run(
            'INSERT OR IGNORE INTO players (id, username, points) VALUES (?, ?, 0)',
            [discordId, username],
            function(err) {
                if (err) reject(err);
                else resolve(this.changes > 0);
            }
        );
    });
}

// Atualiza a pontuação de um jogador
function updatePoints(discordId, pointsChange) {
    return new Promise((resolve, reject) => {
        db.run(
            'UPDATE players SET points = points + ? WHERE id = ?',
            [pointsChange, discordId],
            function(err) {
                if (err) reject(err);
                else resolve(this.changes > 0);
            }
        );
    });
}

// Atualiza estatísticas de vitória
function addVitoria(discordId, quebrouCama = false) {
    return new Promise((resolve, reject) => {
        const camaQuery = quebrouCama ? ', camas_quebradas = camas_quebradas + 1' : '';
        db.run(
            `UPDATE players SET vitorias = vitorias + 1${camaQuery} WHERE id = ?`,
            [discordId],
            function(err) {
                if (err) reject(err);
                else resolve(this.changes > 0);
            }
        );
    });
}

// Atualiza estatísticas de derrota
function addDerrota(discordId, quebrouCama = false) {
    return new Promise((resolve, reject) => {
        const camaQuery = quebrouCama ? ', camas_quebradas = camas_quebradas + 1' : '';
        db.run(
            `UPDATE players SET derrotas = derrotas + 1${camaQuery} WHERE id = ?`,
            [discordId],
            function(err) {
                if (err) reject(err);
                else resolve(this.changes > 0);
            }
        );
    });
}

// Busca o ranking (top N jogadores)
function getRanking(limit = 10) {
    return new Promise((resolve, reject) => {
        db.all(
            'SELECT * FROM players ORDER BY points DESC LIMIT ?',
            [limit],
            (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            }
        );
    });
}

// Busca múltiplos jogadores por IDs e ordena por pontuação
function getPlayersByIds(discordIds) {
    return new Promise((resolve, reject) => {
        const placeholders = discordIds.map(() => '?').join(',');
        db.all(
            `SELECT * FROM players WHERE id IN (${placeholders}) ORDER BY points DESC`,
            discordIds,
            (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            }
        );
    });
}

// Reseta todos os pontos
function resetAllPoints() {
    return new Promise((resolve, reject) => {
        db.run(
            'UPDATE players SET points = 0, vitorias = 0, derrotas = 0, camas_quebradas = 0',
            function(err) {
                if (err) reject(err);
                else resolve(this.changes);
            }
        );
    });
}

// Garante que múltiplos jogadores estejam registrados
async function ensurePlayersRegistered(members) {
    const promises = members.map(member => 
        registerPlayer(member.id, member.user.username)
    );
    await Promise.all(promises);
}

// Atualiza o username de um jogador
function updateUsername(discordId, newUsername) {
    return new Promise((resolve, reject) => {
        db.run(
            'UPDATE players SET username = ? WHERE id = ?',
            [newUsername, discordId],
            function(err) {
                if (err) reject(err);
                else resolve(this.changes > 0);
            }
        );
    });
}

module.exports = {
    db,
    initDatabase,
    getPlayer,
    registerPlayer,
    updatePoints,
    addVitoria,
    addDerrota,
    getRanking,
    getPlayersByIds,
    resetAllPoints,
    ensurePlayersRegistered,
    updateUsername
};

