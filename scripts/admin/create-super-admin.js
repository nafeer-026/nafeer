#!/usr/bin/env node
/**
 * One-time bootstrap: create the first (and only) Super Admin.
 * Refuses to run if a Super Admin already exists.
 *
 *   node scripts/admin/create-super-admin.js owner@example.com [--name "Full Name"] [--invite]
 *
 * Default: creates the account with a strong temporary password, printed ONCE. Sign in at /admin/,
 * then change it (Account page) and turn on two-factor authentication.
 * --invite: sends a Supabase invitation email instead (needs working Auth email/SMTP). If the email
 *           cannot be sent, a one-time invitation link is printed to share manually.
 * Needs SUPABASE_URL and SUPABASE_SERVICE_KEY (and SITE_URL for the invite redirect).
 */
const crypto = require('crypto');
const path = require('path');
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'x'.repeat(32);
const config = require(path.join(__dirname, '../../server/config'));
const { db, auth } = require(path.join(__dirname, '../../server/supabase'));

function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; }

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('Usage: node scripts/admin/create-super-admin.js owner@example.com [--name "Full Name"] [--invite]');
  if (!config.supabaseUrl || !config.serviceKey) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_KEY first.');
  const fullName = arg('--name') || null;
  const invite = process.argv.includes('--invite');

  const existing = await db.select('admin_users', { is_super_admin: 'eq.true', select: 'id,email' }, { single: true });
  if (existing) throw new Error(`A Super Admin already exists (${existing.email}). Refusing to create another.`);
  const member = await db.select('admin_users', { email: `eq.${email}`, select: 'id' }, { single: true });
  if (member) throw new Error('This email already belongs to a team member. Remove that member first or use another email.');

  const users = await auth.admin.listUsers(1, 1000);
  let user = users.find(u => (u.email || '').toLowerCase() === email);
  let tempPassword = null; let link = null;
  const redirect = `${config.siteUrl}/admin/accept-invite/`;

  if (invite) {
    if (user) throw new Error('An auth account with this email already exists; run without --invite to set a temporary password.');
    try { user = await auth.admin.invite(email, { full_name: fullName }, redirect); }
    catch (e) {
      console.warn('Invitation email could not be sent (' + e.message + '). Creating a one-time link instead.');
      const l = await auth.admin.generateLink('invite', email, redirect, { full_name: fullName });
      user = l.user || l; link = l.action_link || (l.properties && l.properties.action_link);
    }
  } else {
    tempPassword = crypto.randomBytes(15).toString('base64url') + '7a';
    if (user) await auth.admin.updateUser(user.id, { password: tempPassword, email_confirm: true });
    else user = await auth.admin.createUser({ email, password: tempPassword, email_confirm: true, user_metadata: { full_name: fullName } });
  }

  await db.insert('admin_users', [{ id: user.id, email, full_name: fullName, status: invite ? 'invited' : 'active', is_super_admin: true }], { returning: false });
  await db.insert('activity_log', [{ actor_id: null, actor_email: 'cli', action: 'team.super_admin_created', target_type: 'admin_user', target_id: user.id, context: { email, method: invite ? 'invite' : 'temporary_password' } }], { returning: false });

  console.log(`\nSuper Admin created: ${email}`);
  if (tempPassword) console.log(`Temporary password (shown once): ${tempPassword}\nSign in at ${config.siteUrl}/admin/ and change it on the Account page, then enable two-factor authentication.`);
  else if (link) console.log(`One-time invitation link (share privately, expires per your Auth settings):\n${link}`);
  else console.log(`An invitation email was sent. The link opens ${redirect}`);
}
main().catch(e => { console.error('Error:', e.message); process.exit(1); });
