const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '..', 'log');
if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });

function logLine(level, msg) {
  const now = new Date();
  const day = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now).replace(/\//g, '-');
  const ts = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now);
  const line = `[${day} ${ts}] [${level}] ${msg}\n`;
  const file = path.join(LOG_DIR, `app-${day}.log`);
  fs.appendFile(file, line, () => {});
}

function log(msg) {
  logLine('INFO', msg);
}

function warn(msg) {
  logLine('WARN', msg);
}

function error(msg) {
  logLine('ERROR', msg);
}

function reqLogger(req, _res, next) {
  log(`${req.method} ${req.originalUrl}`);
  next();
}

module.exports = { log, warn, error, reqLogger };
