const { INSTALLER_TOKEN } = require('../config');

function verifyInstallerToken(req, res, next) {
  if (!INSTALLER_TOKEN) return next();
  const v = String(req.get('x-cpr-token') || '');
  if (v !== INSTALLER_TOKEN) return res.status(403).end();
  next();
}

module.exports = { verifyInstallerToken };
