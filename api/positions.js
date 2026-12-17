/* GET /api/positions — public seat counts and open/closed status for each internship position.
   Seats are only ever changed by an administrator; applications never decrement them. */
const { send, handler, HttpError } = require('./_lib/http');
const { readConfig, publicPositions } = require('./_lib/careers');

module.exports = handler(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET'); throw new HttpError(405, 'method_not_allowed'); }
  const cfg = await readConfig();
  send(res, 200, { ok: true, positions: publicPositions(cfg), updatedAt: cfg.updatedAt }, {
    'Cache-Control': 'public, max-age=0, s-maxage=20, stale-while-revalidate=40'
  });
});
