require('dotenv').config();
const path = require('path');

module.exports = {
  PORT: parseInt(process.env.PORT || '38621', 10),
  DISCORD_TOKEN: process.env.DISCORD_TOKEN || '',
  GUILD_ID: process.env.GUILD_ID || '',
  ADMIN_IDS: (process.env.ADMIN_DISCORD_IDS || '')
    .split(',').map(s => s.trim()).filter(Boolean),

  DB_PATH: process.env.DB_PATH || 'candyplus.db',
  UPDATE_INFO_PATH: path.join(__dirname, '..', 'version.json'),
  LOADER_PATH: path.join(__dirname, '..', 'installer', 'CandyPlusRewrite-Loader.jar'),
  INSTALLER_TOKEN: process.env.INSTALLER_TOKEN || '',
};
