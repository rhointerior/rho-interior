"""Builds the pages from shell.html and pages/*.html.
python3 site-src/build.py                          writes into rho-github/ (the real site)
python3 site-src/build.py --demo OUT --base /x/    writes a noindex copy, forms off, served under /x/"""
import hashlib, os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.join(HERE, '..', 'rho-github')
D = 'Interior design for homes, offices, restaurants and lounges in Lagos, Nigeria.'
# file, address, name on the page bar, section, search description, look (bleed = image or drawing behind the menu)
R = [
    ('welcome', '/', '', '', 'The measure of a room. ' + D, 'welcome'),
    ('home', '/home/', 'Home', '', D, 'bleed'),
    ('services', '/services/', 'Services', 'services', 'Residential, hospitality and commercial interiors, furnishing, styling and consultation.', ''),
    ('process', '/services/process/', 'Process', 'services', 'How a project runs, from brief to handover.', ''),
    ('about', '/about/', 'The story', 'about', 'The idea behind rhö interior.', ''),
    ('density', '/about/density/', 'Density', 'about', 'How much substance occupies a space.', 'bleed'),
    ('flow', '/about/flow/', 'Flow', 'about', 'How air, light and energy move through an environment.', 'bleed'),
    ('both', '/about/both/', 'Both', 'about', 'Great interior design is both things at once.', ''),
    ('measure', '/about/measure/', 'The measure', 'about', 'What we call the measure of a room.', 'bleed'),
    ('who', '/about/who-we-are/', 'Who we are', 'about', 'The people behind rhö interior.', ''),
    ('how', '/about/how-we-work/', 'How we work', 'about', 'A clear brief, a firm plan and a handover on time.', ''),
    ('projects', '/projects/', 'Projects', 'projects', 'Interior design projects by rhö interior in Lagos.', ''),
    ('davonne', '/projects/davonne/', 'Project Davonne', 'projects', 'A family living room in Lekki Phase 1, from measured drawing to finished room.', ''),
    ('davonne-wall', '/projects/davonne/wall/', 'The wall', 'projects', 'Project Davonne: television, shelves, console and concealed light on one wall.', ''),
    ('davonne-plan', '/projects/davonne/plan/', 'The plan', 'projects', 'Project Davonne: the measured plan.', ''),
    ('jones', '/projects/jones/', 'Project Jones', 'projects', 'A living and dining room: curved seating, dark timber and terracotta.', ''),
    ('jones-living', '/projects/jones/living/', 'The living area', 'projects', 'Project Jones: the living area and television wall.', ''),
    ('jones-dining', '/projects/jones/dining/', 'The dining area', 'projects', 'Project Jones: the dining area.', ''),
    ('jones-palette', '/projects/jones/palette/', 'The palette', 'projects', 'Project Jones: mahogany, earth, terracotta, sand and parchment.', ''),
    ('contact', '/contact/', 'Begin a project', 'contact', 'Begin a project with rhö interior.', ''),
    ('join', '/contact/mailing-list/', 'Mailing list', 'contact', 'Hear about new projects by rhö interior.', ''),
]
PAGES = R

def bar(i):
    """The line at the foot of every page: the pages in this section, and the way on."""
    name, path, label, sec = R[i][:4]
    group = [r for r in R if sec and r[3] == sec]
    if sec == 'projects':   # inside a project, list that project's own pages; on Projects, list the projects
        job = path.split('/')[2] if path.count('/') > 2 else ''
        group = [r for r in group if r[1] == '/projects/' or (r[1].split('/')[2] == job if job else r[1].count('/') == 3)]
    links = ''.join(f'<a href="{r[1]}"{" aria-current=page" if r[1] == path else ""}>{r[2]}</a>' for r in group)
    n = [r for r in group if not (sec == 'projects' and r[1] == '/projects/')]
    count = f'<span class="bar__count">{f"{n.index(R[i]) + 1} of {len(n)}" if R[i] in n else f"{len(n)} projects"}</span>' if group else '<span class="bar__hint">Swipe up</span>'
    back = f' data-prev="{R[i-1][1]}" data-prev-name="{R[i-1][2]}"' if i > 1 else ''
    nxt = f'<a class="bar__next" rel="next" href="{R[i+1][1]}"><span>Next</span>{R[i+1][2]}</a>' if i + 1 < len(R) else '<a class="bar__next" href="/home/"><span>Back to</span>Home</a>'
    return f'    <nav class="bar" aria-label="Pages"{back}><div class="wrap bar__in"><div class="bar__list">{links}</div>{count}{nxt}</div></nav>'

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
    return re.sub(r'((?:href|src|data-src|data-prev)=")/', lambda m: m[1] + base, h).replace('srcset="/', 'srcset="' + base).replace('data-final="/', 'data-final="' + base)

if demo:
    for d in ('css', 'js', 'fonts', 'projects', 'about'): shutil.copytree(os.path.join(SITE, d), os.path.join(out, d), dirs_exist_ok=True)
    for f in os.listdir(SITE):
        if re.match(r'(favicon|apple-touch|rho-logo).*\.(svg|png|ico)$', f): shutil.copy(os.path.join(SITE, f), out)
    open(os.path.join(out, '404.html'), 'w', encoding='utf-8').write(finish(open(os.path.join(SITE, '404.html'), encoding='utf-8').read()))
for i, (name, path, label, sec, desc, look) in enumerate(R):
    title = 'rhö interior' if name in ('welcome', 'home') else ('About us' if name == 'about' else label) + ' | rhö interior'
    h = shell
    for k, v in {'HOME': ' data-home' if name == 'welcome' else '', 'BODY': f' class="{look or "inner"}"', 'FROM': str(max(0, i - 1)),
                 'TITLE': title, 'DESC': desc, 'PATH': path, 'MAIN': read('pages', name + '.html')}.items(): h = h.replace('{{' + k + '}}', v)
    h = h.replace('{{BAR}}', bar(i))
    h = re.sub(r'class="nav__sub" href="([^"#]+)"', lambda m: m[0] + (' aria-current="page"' if m[1] == path else ' aria-current="true"' if path.startswith(m[1]) else ''), h)
    if sec: h = h.replace(f'    <a href="/{sec}/">', f'    <a href="/{sec}/" aria-current="{"page" if path == "/" + sec + "/" else "true"}">', 1)
    f = os.path.join(out, path.strip('/'), 'index.html'); os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w', encoding='utf-8').write(finish(h))
if not demo:
    open(os.path.join(SITE, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>https://rhointerior.com{p[1]}</loc></url>\n' for p in PAGES) + '</urlset>\n')
