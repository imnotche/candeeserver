const express = require('express');
const health = require('./routes/health');
const update = require('./routes/update');
const installer = require('./routes/installer');
const client = require('./routes/client');
const { PORT } = require('./config');
require('./db');
const { startBot } = require('./bot');
const { reqLogger, log } = require('./utils/logger');

const app = express();
app.use(express.json());
app.use(reqLogger);

app.use(health);
app.use(update);
app.use(installer);
app.use(client.router);

app.listen(PORT, () => { log(`HTTP listening on ${PORT}`); });
startBot();
