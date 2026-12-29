// Mailing list, step two: the link in the email was opened, so the address is real. Add it, welcome them, tell the studio.
import { STUDIO, LIST, esc, reply, brevo, form, unseal, listed, welcomeHtml } from '../lib/mail.mjs';

export default async (req) => {
  if (req.method !== 'POST') return reply(405, { ok: false });
  if (!process.env.BREVO_API_KEY) { console.error('BREVO_API_KEY is not set'); return reply(500, { ok: false }); }
  let who = null; try { who = unseal((await form(req)).token); } catch (e) { /* not one of our links */ }
  if (!who) return reply(400, { ok: false });
  if (who.late) return reply(410, { ok: false });
  const { email, name } = who;

  try {
    if (await listed(email)) return reply(200, { ok: true });          // opened twice: once is enough
    const c = await brevo('POST', '/v3/contacts', { email, attributes: { FIRSTNAME: name }, listIds: [LIST], updateEnabled: true, emailBlacklisted: false });
    if (c.status >= 300) { console.error('Brevo refused the contact', c.status, c.body.slice(0, 200)); return reply(502, { ok: false }); }
    const sent = await Promise.allSettled([
      brevo('POST', '/v3/smtp/email', { sender: STUDIO, to: [{ email, name }], subject: "You're on the list! 🎉", htmlContent: welcomeHtml(name) }),
      brevo('POST', '/v3/smtp/email', { sender: { name: 'rhö interior form', email: STUDIO.email }, to: [STUDIO], subject: `New subscriber: ${name} <${email}>`,
        htmlContent: `<p>New subscriber, confirmed: <strong>${esc(name)}</strong> &lt;${esc(email)}&gt;</p>` })
    ]);
    sent.forEach((s) => { if (s.status !== 'fulfilled' || s.value.status >= 300) console.error('A welcome or notice email did not send', s.reason || s.value.status); });
    return reply(200, { ok: true });
  } catch (e) { console.error('Confirm failed', e.message); return reply(502, { ok: false }); }
};

export const config = { path: '/api/confirm', rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
