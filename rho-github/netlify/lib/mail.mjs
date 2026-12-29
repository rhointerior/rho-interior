// Shared by the mailing list and enquiry functions.
// The Brevo key lives in the Netlify environment variable BREVO_API_KEY, never in this file.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const STUDIO = { email: 'design@rhointerior.com', name: 'rhö interior' };
export const LIST = 2;
export const EMAIL = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:.]{2,}$/;

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
export const oneLine = (s) => s.replace(/\s+/g, ' ');
export const reply = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function brevo(method, path, payload) {
  const res = await fetch('https://api.brevo.com' + path, {
    method, headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'api-key': process.env.BREVO_API_KEY },
    body: payload ? JSON.stringify(payload) : undefined
  });
  return { status: res.status, body: await res.text() };
}

export async function form(req) {
  const raw = await req.text();
  if (raw.length > 20000) throw new Error('too long');
  return (req.headers.get('content-type') || '').includes('json') ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw));
}

// "trap": the hidden box was filled in, or the form came back faster than a person can type. Refused, and the form says so: a real person must never be told it worked when it didn't.
// "bare": sent straight to this address, not from the form on the site.
export function bot(f) {
  if (clean(f.rho_x7, 50)) return 'trap';
  if (f.t === undefined || f.t === '' || !Number.isFinite(Number(f.t))) return 'bare';
  return Number(f.t) < 2000 ? 'trap' : '';
}

// The confirmation link carries the address, signed, so nothing is stored until it is clicked. Good for seven days.
const sign = (s) => createHmac('sha256', process.env.BREVO_API_KEY).update('rho-mailing-list:' + s).digest('base64url');
export function seal(email, name) {
  const s = Buffer.from(JSON.stringify([email, name, Date.now() + 7 * 864e5])).toString('base64url');
  return s + '.' + sign(s);
}
export function unseal(token) {
  const [s, mac, more] = String(token || '').split('.');
  if (!s || !mac || more !== undefined) return null;
  const a = Buffer.from(mac), b = Buffer.from(sign(s));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const [email, name, until] = JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
  return { email, name, late: Date.now() > until };
}

export async function listed(email) {
  const r = await brevo('GET', '/v3/contacts/' + encodeURIComponent(email));
  if (r.status !== 200) return false;
  const c = JSON.parse(r.body);
  return !c.emailBlacklisted && (c.listIds || []).includes(LIST);
}

const BASE = 'https://scintillating-stardust-2f35e7.netlify.app';
const wordmarkImg = `<img src="${BASE}/rho-email-wordmark.png" width="174" height="86" alt="rhö" style="display:block;border:0;">`;
const logomarkImg = `<img src="${BASE}/rho-email-logomark-parchment.png" width="62" height="83" alt="rhö" style="display:block;border:0;">`;

export const confirmHtml = (link) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>rhö interior</title>
</head>
<body style="margin:0;padding:0;background-color:#1A0E08;">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#1A0E08;padding:40px 16px;">
  <tr>
    <td align="center">
      <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background-color:#1A0E08;border:1px solid #C87848;">

        <!-- HEADER: wordmark + INTERIOR -->
        <tr>
          <td align="center" style="padding:48px 40px 36px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td align="center" style="padding-bottom:12px;">
                  ${wordmarkImg}
                </td>
              </tr>
              <tr>
                <td align="center">
                  <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:10px;letter-spacing:7px;color:#C87848;text-transform:uppercase;">INTERIOR</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- TOP RULE -->
        <tr>
          <td style="padding:0 40px;">
            <div style="height:1px;background-color:#C87848;">&nbsp;</div>
          </td>
        </tr>

        <!-- BODY COPY -->
        <tr>
          <td style="padding:36px 40px 36px;">
            <p style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.85;color:#F0E0CC;">Hello,</p>
            <p style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.85;color:#F0E0CC;">Someone, we hope you, asked to join the <em>rhö interior</em> mailing list with this address. Please confirm it below.</p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 28px;"><tr><td style="background-color:#C87848;"><a href="${link}" style="display:inline-block;padding:15px 28px;font-family:Georgia,'Times New Roman',serif;font-size:15px;color:#1A0E08;text-decoration:none;">Confirm my email</a></td></tr></table>
            <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.85;color:#F0E0CC;">If it wasn't you, ignore this email. You won't be added, and we won't write again.</p>
          </td>
        </tr>

        <!-- ρ LOGOMARK sign-off -->
        <tr>
          <td align="center" style="padding:0 40px 28px;">
            ${logomarkImg}
          </td>
        </tr>

        <!-- BOTTOM RULE -->
        <tr>
          <td style="padding:0 40px;">
            <div style="height:1px;background-color:#C87848;">&nbsp;</div>
          </td>
        </tr>

        <!-- FOOTER -->
        <tr>
          <td align="center" style="padding:22px 40px 36px;">
            <p style="margin:0 0 5px;font-family:Georgia,'Times New Roman',serif;font-size:11px;letter-spacing:0.5px;color:#C87848;">
              <a href="mailto:design@rhointerior.com" style="color:#C87848;text-decoration:none;">design@rhointerior.com</a>
              &nbsp;&nbsp;·&nbsp;&nbsp;
              <a href="https://rhointerior.com" style="color:#C87848;text-decoration:none;">rhointerior.com</a>
            </p>
            <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:12px;font-style:italic;color:#8C7B5E;">Lagos &nbsp;·&nbsp; Nigeria</p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>

</body>
</html>`;

export const alreadyHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>rhö interior</title>
</head>
<body style="margin:0;padding:0;background-color:#1A0E08;">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#1A0E08;padding:40px 16px;">
  <tr>
    <td align="center">
      <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background-color:#1A0E08;border:1px solid #C87848;">

        <!-- HEADER: wordmark + INTERIOR -->
        <tr>
          <td align="center" style="padding:48px 40px 36px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td align="center" style="padding-bottom:12px;">
                  ${wordmarkImg}
                </td>
              </tr>
              <tr>
                <td align="center">
                  <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:10px;letter-spacing:7px;color:#C87848;text-transform:uppercase;">INTERIOR</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- TOP RULE -->
        <tr>
          <td style="padding:0 40px;">
            <div style="height:1px;background-color:#C87848;">&nbsp;</div>
          </td>
        </tr>

        <!-- BODY COPY -->
        <tr>
          <td style="padding:36px 40px 36px;">
            <p style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.85;color:#F0E0CC;">Hello,</p>
            <p style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.85;color:#F0E0CC;">You asked to join the <em>rhö interior</em> mailing list. Good news: you're already on it, so there is nothing more to do.</p>
            <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.85;color:#F0E0CC;">We will keep you up to date with our projects and all we do.</p>
          </td>
        </tr>

        <!-- ρ LOGOMARK sign-off -->
        <tr>
          <td align="center" style="padding:0 40px 28px;">
            ${logomarkImg}
          </td>
        </tr>

        <!-- BOTTOM RULE -->
        <tr>
          <td style="padding:0 40px;">
            <div style="height:1px;background-color:#C87848;">&nbsp;</div>
          </td>
        </tr>

        <!-- FOOTER -->
        <tr>
          <td align="center" style="padding:22px 40px 36px;">
            <p style="margin:0 0 5px;font-family:Georgia,'Times New Roman',serif;font-size:11px;letter-spacing:0.5px;color:#C87848;">
              <a href="mailto:design@rhointerior.com" style="color:#C87848;text-decoration:none;">design@rhointerior.com</a>
              &nbsp;&nbsp;·&nbsp;&nbsp;
              <a href="https://rhointerior.com" style="color:#C87848;text-decoration:none;">rhointerior.com</a>
            </p>
            <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:12px;font-style:italic;color:#8C7B5E;">Lagos &nbsp;·&nbsp; Nigeria</p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>

</body>
</html>`;

export const welcomeHtml = (name) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>rhö interior</title>
</head>
<body style="margin:0;padding:0;background-color:#1A0E08;">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#1A0E08;padding:40px 16px;">
  <tr>
    <td align="center">
      <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background-color:#1A0E08;border:1px solid #C87848;">

        <!-- HEADER: wordmark + INTERIOR -->
        <tr>
          <td align="center" style="padding:48px 40px 36px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td align="center" style="padding-bottom:12px;">
                  ${wordmarkImg}
                </td>
              </tr>
              <tr>
                <td align="center">
                  <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:10px;letter-spacing:7px;color:#C87848;text-transform:uppercase;">INTERIOR</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- TOP RULE -->
        <tr>
          <td style="padding:0 40px;">
            <div style="height:1px;background-color:#C87848;">&nbsp;</div>
          </td>
        </tr>

        <!-- BODY COPY -->
        <tr>
          <td style="padding:36px 40px 36px;">
            <p style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.85;color:#F0E0CC;">Dear ${esc(name || 'Friend')},</p>
            <p style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.85;color:#F0E0CC;">Thank you for your interest in <em>rhö interior</em>. We are delighted to have you on our list. We will keep you up to date with our projects and all we do.</p>
            <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.85;color:#F0E0CC;">Until then, we look forward to welcoming you into a world of considered design.</p>
          </td>
        </tr>

        <!-- ρ LOGOMARK sign-off -->
        <tr>
          <td align="center" style="padding:0 40px 28px;">
            ${logomarkImg}
          </td>
        </tr>

        <!-- BOTTOM RULE -->
        <tr>
          <td style="padding:0 40px;">
            <div style="height:1px;background-color:#C87848;">&nbsp;</div>
          </td>
        </tr>

        <!-- FOOTER -->
        <tr>
          <td align="center" style="padding:22px 40px 36px;">
            <p style="margin:0 0 5px;font-family:Georgia,'Times New Roman',serif;font-size:11px;letter-spacing:0.5px;color:#C87848;">
              <a href="mailto:design@rhointerior.com" style="color:#C87848;text-decoration:none;">design@rhointerior.com</a>
              &nbsp;&nbsp;·&nbsp;&nbsp;
              <a href="https://rhointerior.com" style="color:#C87848;text-decoration:none;">rhointerior.com</a>
            </p>
            <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:12px;font-style:italic;color:#8C7B5E;">Lagos &nbsp;·&nbsp; Nigeria</p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>

</body>
</html>`;
