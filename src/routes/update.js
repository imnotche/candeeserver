const fs = require('fs');
const express = require('express');
const { UPDATE_INFO_PATH } = require('../config');

const router = express.Router();

router.get('/update', (_req, res) => {
  if (!fs.existsSync(UPDATE_INFO_PATH)) return res.status(404).json({ ok: false, error: 'Update information not found.' });
  try {
    const info = JSON.parse(fs.readFileSync(UPDATE_INFO_PATH, 'utf-8'));
    res.json({ ok: true, ...info });
  } catch (e) {
    res.status(500).json({ ok: false, error: 'Failed to read update information.' });
  }
});

module.exports = router;
