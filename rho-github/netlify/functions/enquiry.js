// Studio enquiry form. Emails the enquiry to design@rhointerior.com through Brevo's REST API.
// The API key lives in the Netlify environment variable BREVO_API_KEY, never in this file.
const https = require('https');

const STUDIO = { email: 'design@rhointerior.com', name: 'rhö interior' };
const TYPES = ['Residential interior', 'Hospitality or commercial', 'Furnishing and styling', 'Design consultation', 'Not sure yet'];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const oneLine = (s) => s.replace(/\s+/g, ' ');

function brevoPost(path, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = https.request({
      hostname: 'api.brevo.com', path, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY, 'Content-Length': Buffer.byteLength(body) }
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

const reply = (statusCode, obj) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { ok: false, error: 'Method not allowed' });
  if (!process.env.BREVO_API_KEY) { console.error('BREVO_API_KEY is not set'); return reply(500, { ok: false }); }

  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
  let f;
  try {
    const type = (event.headers['content-type'] || '').toLowerCase();
    f = type.includes('application/json') ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw));
  } catch (e) { return reply(400, { ok: false, error: 'Unreadable request' }); }

  // Bots: a filled honeypot or a form submitted within two seconds of loading is dropped quietly.
  const stamp = Number(f.t);
  if (clean(f.company, 50) || (stamp && Date.now() - stamp < 2000)) return reply(200, { ok: true });

  const name = oneLine(clean(f.name, 120));
  const email = clean(f.email, 200);
  const phone = oneLine(clean(f.phone, 40));
  const location = oneLine(clean(f.location, 120));
  const message = clean(f.message, 4000);
  const type = TYPES.includes(f.type) ? f.type : 'Not sure yet';

  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return reply(400, { ok: false, error: 'Name, a valid email and a message are required' });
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
    const res = await brevoPost('/v3/smtp/email', {
      sender: { name: 'rhö interior website', email: STUDIO.email },
      to: [STUDIO],
      replyTo: { email, name },
      subject: oneLine(`New enquiry: ${name}, ${type}`),
      htmlContent: html
    });
    if (res.status >= 300) { console.error('Brevo rejected enquiry', res.status, res.body.slice(0, 300)); return reply(502, { ok: false }); }
    console.log('Enquiry sent for', email);
    return reply(200, { ok: true });
  } catch (e) {
    console.error('Enquiry send failed', e.message);
    return reply(502, { ok: false });
  }
};
