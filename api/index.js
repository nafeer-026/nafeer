'use strict';
// Every /api/* request is rewritten here (see vercel.json). Logic lives in /server.
const { handle } = require('../server/router');
module.exports = (req, res) => handle(req, res);
