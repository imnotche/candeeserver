const db = require('../db');

function findUserByHWID(hwid) {
  return db.prepare('SELECT * FROM users WHERE hwid = ?').get(hwid);
}
function findUserByName(name) {
  return db.prepare('SELECT * FROM users WHERE name = ?').get(name);
}
function createUser(name, licenseId, discordId) {
  const info = db.prepare('INSERT INTO users(name, license_id, discord_id) VALUES(?,?,?)').run(name, licenseId, discordId || null);
  return db.prepare('SELECT id,name,hwid,license_id,discord_id,created_at,is_banned FROM users WHERE id = ?').get(info.lastInsertRowid);
}
function setUserHWID(userId, hwid) {
  db.prepare('UPDATE users SET hwid = ? WHERE id = ?').run(hwid, userId);
}
function setBanByName(name, banned) {
  const u = db.prepare('SELECT id, hwid, discord_id, license_id FROM users WHERE name = ?').get(name);
  if (!u) return null;
  db.prepare('UPDATE users SET is_banned = ? WHERE id = ?').run(banned ? 1 : 0, u.id);
  if (u.hwid) db.prepare('UPDATE users SET is_banned = ? WHERE hwid = ?').run(banned ? 1 : 0, u.hwid);
  if (u.license_id) db.prepare('UPDATE licenses SET banned = ? WHERE id = ?').run(banned ? 1 : 0, u.license_id);
  db.prepare('INSERT INTO bans(user_id, hwid, discord_id, reason) VALUES(?,?,?,?)').run(u.id, u.hwid || null, u.discord_id || null, banned ? 'ban' : 'unban');
  return u;
}
function linkDiscordByName(name, discordId) {
  const u = db.prepare('SELECT id FROM users WHERE name = ?').get(name);
  if (!u) return null;
  db.prepare('UPDATE users SET discord_id = ? WHERE id = ?').run(discordId, u.id);
  return db.prepare('SELECT id,name,discord_id,hwid,is_banned,created_at FROM users WHERE id = ?').get(u.id);
}
function unlinkDiscordByName(name) {
  const u = db.prepare('SELECT id FROM users WHERE name = ?').get(name);
  if (!u) return null;
  db.prepare('UPDATE users SET discord_id = NULL WHERE id = ?').run(u.id);
  return db.prepare('SELECT id,name,discord_id,hwid,is_banned,created_at FROM users WHERE id = ?').get(u.id);
}

module.exports = { findUserByHWID, findUserByName, createUser, setUserHWID, setBanByName, linkDiscordByName, unlinkDiscordByName };
