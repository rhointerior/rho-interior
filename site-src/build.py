"""Builds the pages from shell.html and pages/*.html.
python3 site-src/build.py                          writes into rho-github/ (the real site)
python3 site-src/build.py --demo OUT --base /x/    writes a noindex copy, forms off, served under /x/"""
import os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.join(HERE, '..', 'rho-github')
D = 'Interior design for homes, offices, restaurants and lounges in Lagos, Nigeria.'
PAGES = [
    ('home', '/', 'rho interior | Interior design, Lagos', 'The measure of a room. ' + D, None),
    ('about', '/about/', 'About | rho interior', 'The idea behind rho interior, and Creative Director Deborah Ahmed.', '/about/'),
    ('services', '/services/', 'Services | rho interior', 'Residential, hospitality and commercial interiors, furnishing, styling and consultation, and how a project runs.', '/services/'),
    ('work', '/work/', 'Work | rho interior', 'Selected interior design projects by rho interior in Lagos.', '/work/'),
    ('davonne', '/work/davonne/', 'Davonne, Lekki Phase 1 | rho interior', 'A family living room in Lekki Phase 1: furniture, lighting and a floating TV console, with measured plan and elevation.', '/work/'),
    ('contact', '/contact/', 'Contact | rho interior', 'Begin a project with rho interior.', '/contact/'),
]
demo = '--demo' in sys.argv
out = sys.argv[sys.argv.index('--demo') + 1] if demo else SITE
base = sys.argv[sys.argv.index('--base') + 1] if demo else '/'
read = lambda *p: open(os.path.join(HERE, *p), encoding='utf-8').read()
shell = read('shell.html')

def finish(h):
    if not demo: return h
    h = re.sub(r'<link rel="canonical"[^>]*>\n|<meta (?:property="og|name="twitter)[^>]*>\n', '', h)
    h = re.sub(r'<script type="application/ld\+json">.*?</script>\n', '', h, flags=re.S)
    if 'name="robots"' not in h: h = h.replace('</title>', '</title>\n<meta name="robots" content="noindex">', 1)
    h = re.sub(r' action="/\.netlify[^"]*"', '', h).replace('"/.netlify/functions/', '"preview:')
    return re.sub(r'((?:href|src|data-src)=")/', lambda m: m[1] + base, h)

if demo:
    for d in ('css', 'js', 'fonts', 'work'): shutil.copytree(os.path.join(SITE, d), os.path.join(out, d), dirs_exist_ok=True)
    for f in os.listdir(SITE):
        if re.match(r'(favicon|apple-touch|rho-logo).*\.(svg|png|ico)$', f): shutil.copy(os.path.join(SITE, f), out)
    open(os.path.join(out, '404.html'), 'w', encoding='utf-8').write(finish(open(os.path.join(SITE, '404.html'), encoding='utf-8').read()))
for name, path, title, desc, cur in PAGES:
    h = shell
    for k, v in {'HOME': ' data-home' if name == 'home' else '', 'BODY': '' if name == 'home' else ' class="inner"',
                 'TITLE': title, 'DESC': desc, 'PATH': path, 'MAIN': read('pages', name + '.html')}.items(): h = h.replace('{{' + k + '}}', v)
    if cur: h = h.replace(f'    <a href="{cur}">', f'    <a href="{cur}" aria-current="{"page" if cur == path else "true"}">', 1)
    f = os.path.join(out, path.strip('/'), 'index.html'); os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w', encoding='utf-8').write(finish(h))
if not demo:
    open(os.path.join(SITE, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>https://rhointerior.com{p[1]}</loc></url>\n' for p in PAGES) + '</urlset>\n')
