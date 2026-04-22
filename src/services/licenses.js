const db = require('../db');

function getLicense(key) {
  return db.prepare('SELECT * FROM licenses WHERE key = ?').get(key);
}
function getLicenseWithUser(key) {
  return db.prepare(`
    SELECT l.id, l.key, l.used, l.banned, l.issued_at, l.used_at,
           u.id AS user_id, u.name AS user_name, u.discord_id, u.hwid, u.is_banned AS user_banned
    FROM licenses l
    LEFT JOIN users u ON u.license_id = l.id
    WHERE l.key = ?
  `).get(key);
}
function markLicenseUsed(id) {
  db.prepare('UPDATE licenses SET used = 1, used_at = datetime(\'now\') WHERE id = ?').run(id);
}
function createLicense(key) {
  return db.prepare('INSERT INTO licenses(key, used, banned) VALUES(?,0,0)').run(key);
}
function listLicenses(status = 'all') {
  let q = 'SELECT id, key, used, banned, issued_at, used_at FROM licenses';
  if (status === 'unused') q += ' WHERE used = 0';
  if (status === 'used') q += ' WHERE used = 1';
  if (status === 'banned') q += ' WHERE banned = 1';
  q += ' ORDER BY id ASC LIMIT 50';
  return db.prepare(q).all();
}

module.exports = {
  getLicense,
  getLicenseWithUser,
  markLicenseUsed,
  createLicense,
  listLicenses
};
