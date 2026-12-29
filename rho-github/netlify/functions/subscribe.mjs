// Mailing list, step one: email a confirmation link. Nobody joins the list here; that happens in confirm.mjs.
import { STUDIO, EMAIL, clean, oneLine, reply, brevo, form, bot, seal, listed, confirmHtml, alreadyHtml } from '../lib/mail.mjs';

export default async (req) => {
  if (req.method !== 'POST') return reply(405, { ok: false });
  if (!process.env.BREVO_API_KEY) { console.error('BREVO_API_KEY is not set'); return reply(500, { ok: false }); }
  let f; try { f = await form(req); } catch (e) { return reply(400, { ok: false }); }

  const b = bot(f);
  if (b === 'bare') return reply(400, { ok: false });
  const name = oneLine(clean(f.name, 120)), email = clean(f.email, 200).toLowerCase();
  // no real name holds a web address
  if (b || /https?:|www\.|\.(com|net|org|ru|xyz|top)\b/i.test(name)) { console.log('Sign-up refused:', b || 'web address in the name'); return reply(422, { ok: false }); }
  if (!name || !EMAIL.test(email)) return reply(400, { ok: false });

  try {
    const r = await brevo('POST', '/v3/smtp/email', {
      sender: STUDIO, to: [{ email, name }], ...(await listed(email)
        ? { subject: "You're already on our list", htmlContent: alreadyHtml }       // said by email, so the page never reveals who is on the list
        : { subject: 'Please confirm your email', htmlContent: confirmHtml(`https://rhointerior.com/confirm/#${seal(email, name)}`) })
    });
    if (r.status >= 300) { console.error('Brevo refused the confirmation email', r.status, r.body.slice(0, 200)); return reply(502, { ok: false }); }
    return reply(200, { ok: true });
  } catch (e) { console.error('Sign-up failed', e.message); return reply(502, { ok: false }); }
};

// at most 5 sign-ups from one place in three minutes
export const config = { path: '/api/subscribe', rateLimit: { windowLimit: 5, windowSize: 180, aggregateBy: ['ip', 'domain'] } };
