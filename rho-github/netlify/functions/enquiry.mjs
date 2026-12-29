// Enquiry form: emails the enquiry to design@rhointerior.com.
import { STUDIO, EMAIL, esc, clean, oneLine, reply, brevo, form, bot } from '../lib/mail.mjs';

const TYPES = ['Residential interior', 'Hospitality or commercial', 'Furnishing and styling', 'Design consultation', 'Not sure yet'];

export default async (req) => {
  if (req.method !== 'POST') return reply(405, { ok: false });
  if (!process.env.BREVO_API_KEY) { console.error('BREVO_API_KEY is not set'); return reply(500, { ok: false }); }
  let f; try { f = await form(req); } catch (e) { return reply(400, { ok: false }); }
  const b = bot(f);
  if (b === 'bare') return reply(400, { ok: false });
  if (b) { console.log('Enquiry refused as a bot'); return reply(422, { ok: false }); }

  const name = oneLine(clean(f.name, 120));
  const email = clean(f.email, 200);
  const phone = oneLine(clean(f.phone, 40));
  const location = oneLine(clean(f.location, 120));
  const message = clean(f.message, 4000);
  const type = TYPES.includes(f.type) ? f.type : 'Not sure yet';

  if (!name || !message || !EMAIL.test(email)) {
    return reply(400, { ok: false });
  }

  const row = (k, v) => `<tr><td style="padding:6px 16px 6px 0;color:#8C7B5E;vertical-align:top;white-space:nowrap;">${k}</td><td style="padding:6px 0;">${v}</td></tr>`;
  const html = `<div style="font-family:Georgia,serif;font-size:15px;line-height:1.6;color:#1A0E08;">
<p style="margin:0 0 16px;">New enquiry from the rhö interior website.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;">
${row('Name', esc(name))}${row('Email', `<a href="mailto:${esc(email)}">${esc(email)}</a>`)}${phone ? row('Phone', esc(phone)) : ''}${row('Project', esc(type))}${location ? row('Location', esc(location)) : ''}
</table>
<p style="margin:20px 0 6px;color:#8C7B5E;">About the space</p>
<p style="margin:0;white-space:pre-wrap;">${esc(message)}</p>
</div>`;

  try {
    const res = await brevo('POST', '/v3/smtp/email', {
      sender: { name: 'rhö interior website', email: STUDIO.email }, to: [STUDIO], replyTo: { email, name },
      subject: oneLine(`New enquiry: ${name}, ${type}`), htmlContent: html
    });
    if (res.status >= 300) { console.error('Brevo refused the enquiry', res.status, res.body.slice(0, 200)); return reply(502, { ok: false }); }
    return reply(200, { ok: true });
  } catch (e) { console.error('Enquiry failed', e.message); return reply(502, { ok: false }); }
};

export const config = { path: '/api/enquiry', rateLimit: { windowLimit: 5, windowSize: 180, aggregateBy: ['ip', 'domain'] } };
