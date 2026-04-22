const express = require('express');
const router = express.Router();

router.get('/', (_req, res) => res.json({ name: 'CandyPlusRewrite Official API', ok: true }));

module.exports = router;
