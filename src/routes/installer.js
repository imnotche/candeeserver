const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const { LOADER_PATH } = require('../config');
const { verifyInstallerToken } = require('../utils/mw');

const router = express.Router();

router.get('/installer/loader', verifyInstallerToken, (req, res) => {
  if (!fs.existsSync(LOADER_PATH)) return res.status(404).end();
  const st = fs.statSync(LOADER_PATH);
  const etag = `W/"${st.size}-${Number(st.mtime)}"`;
  res.setHeader('Content-Type', 'application/java-archive');
  res.setHeader('Content-Length', String(st.size));
  res.setHeader('Last-Modified', st.mtime.toUTCString());
  res.setHeader('ETag', etag);
  if (req.headers['if-none-match'] === etag) return res.status(304).end();
  fs.createReadStream(LOADER_PATH).pipe(res);
});

router.get('/installer/loader.sha256', verifyInstallerToken, (_req, res) => {
  if (!fs.existsSync(LOADER_PATH)) return res.status(404).end();
  const h = crypto.createHash('sha256');
  fs.createReadStream(LOADER_PATH)
    .on('data', c => h.update(c))
    .on('end', () => res.type('text/plain').send(h.digest('hex')));
});

module.exports = router;
