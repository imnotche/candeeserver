const { Client, GatewayIntentBits, REST, Routes } = require('discord.js');
const { DISCORD_TOKEN, GUILD_ID } = require('../config');
const db = require('../db');
const { commands, handleInteraction } = require('./commands');

const bot = new Client({ intents: [GatewayIntentBits.Guilds] });
const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

async function deploy() {
  const app = await rest.get(Routes.oauth2CurrentApplication());
  await rest.put(Routes.applicationGuildCommands(app.id, GUILD_ID), { body: commands.map(c => c.toJSON()) });
}

function startBot() {
  bot.once('ready', async () => { try { await deploy(); } catch {} });
  bot.on('interactionCreate', (i) => handleInteraction(i, db));
  bot.login(DISCORD_TOKEN);
  return bot;
}

module.exports = { startBot };
