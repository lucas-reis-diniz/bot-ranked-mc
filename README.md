# 🎮 Bot Ranked BedWars

Bot de Discord completo para gerenciar um sistema de Ranked BedWars com fila automática, matchmaking balanceado e sistema de pontuação.

![Discord.js](https://img.shields.io/badge/discord.js-v14-blue)
![Node.js](https://img.shields.io/badge/node.js-18+-green)
![License](https://img.shields.io/badge/license-MIT-yellow)

## ✨ Funcionalidades

### 🎯 Sistema de Fila Automática
- Detecta automaticamente quando 8 jogadores entram no canal **FILA**
- Cria times balanceados baseado na pontuação dos jogadores
- Gera canais de voz temporários para cada time
- Define capitães automaticamente (maior pontuação)

### 📊 Sistema de Pontuação
- **Vitória:** +15 pontos para todos do time
- **Quebrou a cama:** +15 pontos adicionais
- **Derrota:** -10 pontos para todos do time

### 🏆 Ranking & Estatísticas
- Sistema de ranking com top jogadores
- Estatísticas detalhadas por jogador
- Win rate, vitórias, derrotas e camas quebradas

## 📁 Estrutura do Projeto

```
bot-thi-treino/
├── src/
│   ├── commands/
│   │   ├── registrar.js    # Registra jogadores
│   │   ├── resultado.js    # Registra resultado de partidas
│   │   ├── pontos.js       # Mostra pontos de um jogador
│   │   ├── ranking.js      # Exibe o ranking
│   │   └── reset.js        # Reseta todos os pontos
│   ├── events/
│   │   ├── ready.js        # Evento de inicialização
│   │   ├── interactionCreate.js  # Processa comandos
│   │   └── voiceUpdate.js  # Sistema de fila automática
│   ├── database.js         # Módulo SQLite
│   ├── config.json         # Configurações do bot
│   └── index.js           # Arquivo principal
├── package.json
└── README.md
```

## 🚀 Instalação

### 1. Pré-requisitos
- [Node.js](https://nodejs.org/) versão 18 ou superior
- Uma aplicação no [Discord Developer Portal](https://discord.com/developers/applications)

### 2. Clone o projeto
```bash
cd bot-thi-treino
```

### 3. Instale as dependências
```bash
npm install
```

### 4. Configure o bot

Edite o arquivo `src/config.json`:

```json
{
  "token": "SEU_TOKEN_DO_BOT",
  "clientId": "ID_DA_APLICACAO",
  "guildId": "ID_DO_SERVIDOR"
}
```

#### Como obter os IDs:

1. **Token do Bot:**
   - Acesse o [Discord Developer Portal](https://discord.com/developers/applications)
   - Selecione sua aplicação → Bot → Reset Token → Copie o token

2. **Client ID:**
   - Na mesma página, vá em "General Information"
   - Copie o "Application ID"

3. **Guild ID:**
   - No Discord, ative o "Modo Desenvolvedor" (Configurações → Avançado)
   - Clique com botão direito no servidor → "Copiar ID do servidor"

### 5. Configure as permissões do bot

Ao adicionar o bot ao servidor, use este link (substitua `CLIENT_ID`):

```
https://discord.com/api/oauth2/authorize?client_id=CLIENT_ID&permissions=8&scope=bot%20applications.commands
```

Ou certifique-se que o bot tenha as seguintes permissões:
- Gerenciar Canais
- Mover Membros
- Enviar Mensagens
- Usar Embeds
- Ver Canais

### 6. Crie o canal de FILA

Crie um canal de voz no seu servidor com o nome exato: **FILA**

### 7. Inicie o bot

```bash
npm start
```

Ou para desenvolvimento (auto-reload):
```bash
npm run dev
```

## 📋 Comandos

| Comando | Descrição | Permissão |
|---------|-----------|-----------|
| `/registrar [jogador]` | Registra um jogador no sistema | Todos |
| `/pontos [jogador]` | Mostra pontos e estatísticas | Todos |
| `/ranking [quantidade]` | Exibe o top jogadores | Todos |
| `/resultado` | Registra resultado de uma partida | Admin |
| `/reset` | Reseta todos os pontos | Admin |

### Exemplo de uso do `/resultado`

```
/resultado time_vencedor:1 quebrou_cama:@Jogador time1_p1:@J1 time1_p2:@J2 time1_p3:@J3 time1_p4:@J4 time2_p1:@J5 time2_p2:@J6 time2_p3:@J7 time2_p4:@J8
```

## 🎮 Como Funciona a Fila

1. **Jogadores entram no canal FILA**
2. **Quando 8 jogadores estão presentes:**
   - O bot ordena por pontuação (maior → menor)
   - Distribui em formato "snake draft" para balancear:
     ```
     Jogador 1 → Time 1 (Capitão)
     Jogador 2 → Time 2 (Capitão)
     Jogador 3 → Time 2
     Jogador 4 → Time 1
     Jogador 5 → Time 1
     Jogador 6 → Time 2
     Jogador 7 → Time 2
     Jogador 8 → Time 1
     ```
   - Cria canais temporários "Time 1" e "Time 2"
   - Move os jogadores automaticamente
   - Anuncia os times no chat

3. **Após a partida:**
   - Admin usa `/resultado` para registrar o vencedor
   - Pontos são distribuídos automaticamente

## 🗃️ Banco de Dados

O bot usa SQLite para armazenar os dados localmente no arquivo `src/bedwars.db`.

**Estrutura da tabela `players`:**
```sql
CREATE TABLE players (
    id TEXT PRIMARY KEY,       -- Discord ID
    username TEXT,             -- Nome do usuário
    points INTEGER DEFAULT 0,  -- Pontuação
    vitorias INTEGER DEFAULT 0,
    derrotas INTEGER DEFAULT 0,
    camas_quebradas INTEGER DEFAULT 0,
    created_at DATETIME
);
```

## 🎨 Personalização

### Cores dos Embeds
Edite em `src/config.json`:
```json
"colors": {
    "primary": "#3498db",
    "success": "#2ecc71", 
    "warning": "#f1c40f",
    "error": "#e74c3c",
    "bedwars": "#ff6b35"
}
```

### Sistema de Pontos
```json
"points": {
    "vitoria": 15,
    "quebrouCama": 15,
    "derrota": -10
}
```

## ❓ Solução de Problemas

### "Token inválido"
- Verifique se o token está correto em `config.json`
- Gere um novo token no Developer Portal se necessário

### "Comandos não aparecem"
- Aguarde até 1 hora para comandos globais
- Use `guildId` para testes (atualiza instantaneamente)

### "Bot não move jogadores"
- Verifique se o bot tem permissão "Mover Membros"
- O bot precisa ter um cargo acima dos jogadores na hierarquia

### "Fila não está funcionando"
- Certifique-se que o canal se chama exatamente "FILA"
- Verifique se o bot consegue ver o canal de voz

## 📝 Licença

Este projeto está sob a licença MIT. Sinta-se livre para usar e modificar!

---

Feito com ❤️ para a comunidade BedWars








