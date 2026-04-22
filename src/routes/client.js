const crypto = require('crypto');
const express = require('express');
const db = require('../db');
const { toJstString, pad3 } = require('../utils/fmt');
const { getLicense, markLicenseUsed, listLicenses, createLicense } = require('../services/licenses');
const { findUserByName, findUserByHWID, createUser, setUserHWID, setBanByName } = require('../services/users');

const router = express.Router();

router.post('/register', (req, res) => {
  const { name, license, discord_id } = req.body || {};
  if (!name || !license) return res.status(400).json({ ok: false, error: '入力不足', detail: 'name と license を指定してください' });
  const lic = getLicense(license);
  if (!lic) return res.status(400).json({ ok: false, error: 'ライセンス不正', detail: '指定のライセンスが見つかりません' });
  if (lic.used) return res.status(409).json({ ok: false, error: 'ライセンス使用済み' });
  if (lic.banned) return res.status(403).json({ ok: false, error: 'ライセンスBAN' });
  if (findUserByName(name)) return res.status(409).json({ ok: false, error: '名前は使用中' });
  const user = createUser(name, lic.id, discord_id);
  markLicenseUsed(lic.id);
  return res.status(201).json({ ok: true, message: '登録が完了しました。クライアント初回起動で HWID が自動登録されます。', user });
});

router.post('/client/register', (req, res) => {
  const { name, hwid } = req.body || {};
  if (!name || !hwid) return res.status(400).json({ ok: false, error: '入力不足' });
  const user = findUserByName(name);
  if (!user) return res.status(401).json({ ok: false, error: '未登録' });
  if (user.is_banned) return res.status(403).json({ ok: false, error: 'BAN中' });
  if (user.hwid && user.hwid !== hwid) return res.status(409).json({ ok: false, error: 'HWID不一致' });
  if (!user.hwid) setUserHWID(user.id, hwid);
  const updated = findUserByName(name);
  return res.json({ ok: true, message: 'クライアント登録が完了しました', user: { id: updated.id, name: updated.name, hwid: updated.hwid, discord_id: updated.discord_id } });
});

router.post('/client/login', (req, res) => {
  const { hwid } = req.body || {};
  if (!hwid) return res.status(400).json({ ok: false, error: '入力不足' });
  const u = findUserByHWID(hwid);
  if (!u) return res.status(401).json({ ok: false, error: '未登録' });
  if (u.is_banned) return res.status(403).json({ ok: false, error: 'BAN中' });
  return res.json({ ok: true, message: 'ログイン成功', user: { id: u.id, name: u.name, hwid: u.hwid } });
});

router.get('/client/allow', (req, res) => {
  const hwid = req.query.hwid || '';
  const u = findUserByHWID(hwid);
  if (!u) return res.json({ allow: false, reason: 'not_registered' });
  if (u.is_banned) return res.json({ allow: false, reason: 'banned' });
  return res.json({ allow: true });
});

router.get('/client/allow.txt', (req, res) => {
  const hwid = req.query.hwid || '';
  const u = findUserByHWID(hwid);
  if (!u || u.is_banned) return res.type('text/plain').send('DENY');
  return res.type('text/plain').send('ALLOW');
});

function licenseKey() {
  return 'CPR-' + crypto.randomBytes(5).toString('base64url') + '-' + crypto.randomBytes(10).toString('base64url');
}
function usersList(limit = 20) {
  return db.prepare('SELECT id,name,hwid,discord_id,is_banned,created_at FROM users ORDER BY id ASC LIMIT ?').all(limit);
}
function formatLicenses(rows) {
  const header = 'ID   | status            | key                                   | issued_at(JST)       | used_at(JST)';
  const sep    = '-----+------------------+----------------------------------------+---------------------+---------------------';
  const lines = rows.map(r => {
    const st = (r.banned ? 'banned' : (r.used ? 'used' : 'unused')).padEnd(16, ' ');
    return `${String(r.id).padStart(3, '0')} | ${st} | ${r.key} | ${toJstString(r.issued_at)} | ${r.used ? toJstString(r.used_at) : '-'}`;
  });
  return [header, sep, ...lines].join('\n').slice(0, 1900);
}
function formatUsers(rows) {
  const header = 'ID   | name         | hwid                               | discord_id           | banned | created_at(JST)';
  const sep    = '-----+--------------+------------------------------------+----------------------+--------+---------------------';
  const lines = rows.map(r => `${String(r.id).padStart(3,'0')} | ${r.name} | ${r.hwid || '-'} | ${r.discord_id || '-'} | ${r.is_banned ? 'true ' : 'false'} | ${toJstString(r.created_at)}`);
  return [header, sep, ...lines].join('\n').slice(0, 1900);
}

module.exports = { router, licenseKey, listLicenses, usersList, formatLicenses, formatUsers, setBanByName };
