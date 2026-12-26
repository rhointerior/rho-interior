"""Builds the pages from shell.html and pages/*.html.
python3 site-src/build.py                          writes into rho-github/ (the real site)
python3 site-src/build.py --demo OUT --base /x/    writes a noindex copy, forms off, served under /x/"""
import hashlib, os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.join(HERE, '..', 'rho-github')
D = 'Interior design for homes, offices, restaurants and lounges in Lagos, Nigeria.'
PAGES = [
    ('welcome', '/', 'rhö interior', 'The measure of a room. ' + D, None),
    ('home', '/home/', 'rhö interior', D, None),
    ('about', '/about/', 'About | rhö interior', 'The idea behind rhö interior, and Creative Director Deborah Ahmed.', '/about/'),
    ('services', '/services/', 'Services | rhö interior', 'Residential, hospitality and commercial interiors, furnishing, styling and consultation, and how a project runs.', '/services/'),
    ('projects', '/projects/', 'Projects | rhö interior', 'Selected interior design projects by rhö interior in Lagos.', '/projects/'),
    ('davonne', '/projects/davonne/', 'Davonne, Lekki Phase 1 | rhö interior', 'A family living room in Lekki Phase 1: furniture, lighting and a floating TV console, with measured plan and elevation.', '/projects/'),
    ('contact', '/contact/', 'Contact | rhö interior', 'Begin a project with rhö interior.', '/contact/'),
]
demo = '--demo' in sys.argv
out = sys.argv[sys.argv.index('--demo') + 1] if demo else SITE
base = sys.argv[sys.argv.index('--base') + 1] if demo else '/'
read = lambda *p: open(os.path.join(HERE, *p), encoding='utf-8').read()
shell = read('shell.html')

def stamp(m):
    data = open(os.path.join(SITE, m[2].lstrip('/')), 'rb').read()
    return f'{m[1]}{m[2]}?v={hashlib.md5(data).hexdigest()[:8]}"'

def finish(h):
    h = re.sub(r'((?:href|src)=")(/(?:css|js)/[^"?]+)"', stamp, h)   # new version, new address: no stale copies
    if not demo: return h
    h = re.sub(r'<link rel="canonical"[^>]*>\n|<meta (?:property="og|name="twitter)[^>]*>\n', '', h)
    h = re.sub(r'<script type="application/ld\+json">.*?</script>\n', '', h, flags=re.S)
    if 'name="robots"' not in h: h = h.replace('</title>', '</title>\n<meta name="robots" content="noindex">', 1)
    h = re.sub(r' action="/\.netlify[^"]*"', '', h).replace('"/.netlify/functions/', '"preview:')
    return re.sub(r'((?:href|src|data-src)=")/', lambda m: m[1] + base, h).replace('srcset="/', 'srcset="' + base).replace('data-final="/', 'data-final="' + base)

if demo:
    for d in ('css', 'js', 'fonts', 'projects', 'about'): shutil.copytree(os.path.join(SITE, d), os.path.join(out, d), dirs_exist_ok=True)
    for f in os.listdir(SITE):
        if re.match(r'(favicon|apple-touch|rho-logo).*\.(svg|png|ico)$', f): shutil.copy(os.path.join(SITE, f), out)
    open(os.path.join(out, '404.html'), 'w', encoding='utf-8').write(finish(open(os.path.join(SITE, '404.html'), encoding='utf-8').read()))
for name, path, title, desc, cur in PAGES:
    h = shell
    for k, v in {'HOME': ' data-home' if name == 'welcome' else '', 'BODY': {'welcome': ' class="welcome"', 'home': ''}.get(name, ' class="inner"'),
                 'TITLE': title, 'DESC': desc, 'PATH': path, 'MAIN': read('pages', name + '.html')}.items(): h = h.replace('{{' + k + '}}', v)
    if cur: h = h.replace(f'    <a href="{cur}">', f'    <a href="{cur}" aria-current="{"page" if cur == path else "true"}">', 1)
    if name == 'welcome': h = re.sub(r'<footer.*?</footer>\n', '', h, flags=re.S)
    f = os.path.join(out, path.strip('/'), 'index.html'); os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w', encoding='utf-8').write(finish(h))
if not demo:
    open(os.path.join(SITE, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>https://rhointerior.com{p[1]}</loc></url>\n' for p in PAGES) + '</urlset>\n')
