'use strict';
// Dynamic route depth 6: forwards every /api/* request to the shared router (Vercel has no catch-all for plain functions).
const { handle } = require('../../../../../../server/router');
module.exports = (req, res) => handle(req, res);
