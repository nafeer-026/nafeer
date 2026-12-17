/* POST /api/upload?kind=cv|photo — stores one applicant file privately and returns a signed,
   short-lived token that /api/apply accepts in place of the file.
   The raw file is the request body (one file per request keeps every request well under
   Vercel's 4.5 MB body limit). Headers: Content-Type, X-File-Name (URI-encoded). */
const { send, handler, HttpError, readBody, query, clientIp, rateLimit, sameOrigin, sign, randomId } = require('./_lib/http');
const storage = require('./_lib/storage');
const { LIMITS, checkUpload, cleanFileName } = require('./_lib/careers');

module.exports = handler(async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); throw new HttpError(405, 'method_not_allowed'); }
  if (!sameOrigin(req)) throw new HttpError(403, 'forbidden');
  if (!storage.isConfigured()) throw new HttpError(503, 'not_configured');
  sign('upload', {}); // fails early with 503 when ADMIN_SECRET is missing
  const kind = query(req).get('kind');
  if (kind !== 'cv' && kind !== 'photo') throw new HttpError(400, 'invalid_kind');
  if (!rateLimit('upload:' + clientIp(req), 20, 60 * 60 * 1000)) throw new HttpError(429, 'rate_limited');
  let name = 'file';
  try { name = cleanFileName(decodeURIComponent(String(req.headers['x-file-name'] || 'file'))); } catch (e) { name = 'file'; }
  let buf;
  try { buf = await readBody(req, LIMITS[kind]); }
  catch (e) { if (e instanceof HttpError && e.status === 413) throw new HttpError(413, 'file_too_large'); throw e; }
  let info;
  try { info = checkUpload(kind, name, buf); } catch (code) { if (typeof code === 'string') throw new HttpError(code === 'file_too_large' ? 413 : 400, code); throw code; }
  const month = new Date().toISOString().slice(0, 7);
  const pathname = `careers/uploads/${month}/${randomId(16)}/${kind}.${info.ext}`;
  await storage.put(pathname, buf, info.contentType);
  const token = sign('upload', { p: pathname, k: kind, n: name, s: buf.length, t: info.contentType, exp: Date.now() + 2 * 60 * 60 * 1000 });
  send(res, 200, { ok: true, token, name, size: buf.length });
});
