/* POST /api/apply — receives one internship application (JSON). Files are uploaded first with
   /api/upload; this endpoint receives their signed tokens. The application is stored privately
   in Vercel Blob and the recruitment team is emailed (Resend) when configured. */
const { send, handler, HttpError, readJSON, clientIp, rateLimit, sameOrigin, verify, sign, siteOrigin, randomId } = require('./_lib/http');
const storage = require('./_lib/storage');
const { readConfig, isAccepting, validateApplication, appPath, notify } = require('./_lib/careers');

module.exports = handler(async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); throw new HttpError(405, 'method_not_allowed'); }
  if (!sameOrigin(req)) throw new HttpError(403, 'forbidden');
  if (!storage.isConfigured()) throw new HttpError(503, 'not_configured');
  const body = await readJSON(req, 24 * 1024);

  // Honeypot: real people never see or fill this field. Pretend success, store nothing.
  if (typeof body.website === 'string' && body.website.trim()) return send(res, 200, { ok: true, notified: true });

  if (!rateLimit('apply:' + clientIp(req), 6, 60 * 60 * 1000)) throw new HttpError(429, 'rate_limited');

  const v = validateApplication(body);
  if (!v.ok) return send(res, 422, { ok: false, error: 'validation', fields: v.errors });
  const d = v.data;

  const cfg = await readConfig({ fresh: true });
  if (!isAccepting(cfg, d.position)) return send(res, 409, { ok: false, error: 'position_closed' });

  const cv = verify('upload', body.cvToken);
  const photo = verify('upload', body.photoToken);
  const fields = {};
  if (!cv || cv.k !== 'cv') fields.cv = 'expired';
  if (!photo || photo.k !== 'photo') fields.photo = 'expired';
  if (Object.keys(fields).length) return send(res, 422, { ok: false, error: 'validation', fields });
  const [cvOk, photoOk] = await Promise.all([storage.exists(cv.p), storage.exists(photo.p)]);
  if (!cvOk || !photoOk) return send(res, 422, { ok: false, error: 'validation', fields: { ...(cvOk ? {} : { cv: 'expired' }), ...(photoOk ? {} : { photo: 'expired' }) } });

  const now = new Date();
  const id = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z') + '-' + randomId(6);
  const app = {
    id, position: d.position, lang: d.lang, submittedAt: now.toISOString(),
    name: d.name, email: d.email, phone: d.phone, motivation: d.motivation,
    country: d.country, linkedin: d.linkedin, portfolio: d.portfolio, comments: d.comments,
    consent: true,
    files: {
      cv: { path: cv.p, name: cv.n, size: cv.s, type: cv.t },
      photo: { path: photo.p, name: photo.n, size: photo.s, type: photo.t }
    }
  };
  await storage.putJSON(appPath(d.position, id), app);

  const adminUrl = `${siteOrigin(req)}/admin/careers/?position=${encodeURIComponent(d.position)}&id=${encodeURIComponent(id)}`;
  const exp = Date.now() + 90 * 24 * 60 * 60 * 1000;
  const dl = k => `${siteOrigin(req)}/api/admin/?action=dl&t=${encodeURIComponent(sign('dl', { p: d.position, i: id, k, exp }))}`;
  const links = { cv: dl('cv'), photo: dl('photo') };
  const mail = await notify(app, adminUrl, links);
  send(res, 200, mail.sent ? { ok: true, id, notified: true } : { ok: true, id, notified: false, adminUrl, cvUrl: links.cv, photoUrl: links.photo });
});
