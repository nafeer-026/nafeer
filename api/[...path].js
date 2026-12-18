'use strict';
// Catch-all: every /api/* request lands here (Vercel file-based routing). Logic lives in /server.
const { handle } = require('../server/router');
module.exports = (req, res) => handle(req, res);
