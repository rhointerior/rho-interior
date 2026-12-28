"""Builds the pages from shell.html and pages/*.html.
python3 site-src/build.py                          writes into rho-github/ (the real site)
python3 site-src/build.py --demo OUT --base /x/    writes a noindex copy, forms off, served under /x/"""
import hashlib, os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.join(HERE, '..', 'rho-github')
D = 'Interior design for homes, offices, restaurants and lounges in Lagos, Nigeria.'
# One page per menu line. Each page is a stack of full screens, and scrolling glides from one to the next.
# file, address, name, section, search description, screens: (file, anchor, name)
R = [
    ('welcome', '/', '', '', 'The measure of a room. ' + D, []),
    ('home', '/home/', 'Home', '', D, [('home', 'home', 'Home')]),
    ('services', '/services/', 'Services', 'services', 'Residential, hospitality and commercial interiors, furnishing, styling and consultation, and how a project runs.',
        [('services', 'what-we-do', 'Services'), ('process', 'process', 'Process')]),
    ('about', '/about/', 'About us', 'about', 'The idea behind rhö interior, the people and how we work.',
        [('about', 'story', 'The story'), ('density', 'density', 'Density'), ('flow', 'flow', 'Flow'), ('both', 'both', 'Both'),
         ('who', 'who-we-are', 'Who we are'), ('how', 'how-we-work', 'How we work')]),
    ('projects', '/projects/', 'Projects', 'projects', 'Interior design projects by rhö interior: Project Davonne and Project Jones.',
        [('davonne', 'davonne', 'Project Davonne'), ('jones', 'jones', 'Project Jones')]),
    ('contact', '/contact/', 'Contact', 'contact', 'Begin a project with rhö interior, or join the mailing list.',
        [('contact', 'begin', 'Begin a project'), ('join', 'mailing-list', 'Mailing list')]),
]
# addresses the preview used before, and where each part lives now
MOVED = {'services/process': 'services/#process', 'about/density': 'about/#density', 'about/flow': 'about/#flow', 'about/both': 'about/#both', 'about/measure': 'about/#both',
    'about/who-we-are': 'about/#who-we-are', 'about/how-we-work': 'about/#how-we-work', 'projects/davonne': 'projects/#davonne', 'projects/jones': 'projects/#jones',
    'projects/davonne/wall': 'projects/#wall', 'projects/davonne/plan': 'projects/#plan', 'projects/jones/living': 'projects/#living', 'projects/jones/dining': 'projects/#dining',
    'projects/jones/palette': 'projects/#palette', 'contact/mailing-list': 'contact/#mailing-list'}

def bar(i, k):
    """The line at the foot of every screen: the parts of this page, and at the end the way on."""
    parts = R[i][5]
    links = ''.join(f'<a href="#{s[1]}"{" aria-current=true" if j == k else ""}>{s[2]}</a>' for j, s in enumerate(parts)) if len(parts) > 1 else ''
    count = f'<span class="bar__count">{k + 1} of {len(parts)}</span>' if len(parts) > 1 else '<span class="bar__hint">Swipe up</span>'
    if k + 1 < len(parts): on = f'<a class="bar__down" href="#{parts[k + 1][1]}">Scroll</a>'
    elif i + 1 < len(R): on = f'<a class="bar__next" rel="next" href="{R[i + 1][1]}"><span>Next</span>{R[i + 1][2]}</a>'
    else: on = '<a class="bar__next" href="/home/"><span>Back to</span>Home</a>'
    return f'    <nav class="bar" aria-label="On this page"><div class="wrap bar__in"><div class="bar__list">{links}</div>{count}{on}</div></nav>'

def screens(i):
    out = ''
    for k, (file, anchor, name) in enumerate(R[i][5]):
        h = re.sub(r'\n<script.*?</script>\n?', '', read('pages', file + '.html')).replace('{{BAR}}', bar(i, k))
        h = h.replace('<section class="', f'<section id="{anchor}" data-name="{name}" class="', 1).replace('id="t"', f'id="t-{anchor}"').replace('aria-labelledby="t"', f'aria-labelledby="t-{anchor}"')
        if k: h = re.sub(r'<h1 (.*?)</h1>', r'<h2 \1</h2>', h, flags=re.S)
        out += h + '\n'
    return out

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
    return re.sub(r'((?:href|src|data-src|data-prev|data-next)=")/', lambda m: m[1] + base, h).replace('srcset="/', 'srcset="' + base).replace('data-final="/', 'data-final="' + base)

if demo:
    for d in ('css', 'js', 'fonts', 'projects', 'about'): shutil.copytree(os.path.join(SITE, d), os.path.join(out, d), dirs_exist_ok=True)
    for f in os.listdir(SITE):
        if re.match(r'(favicon|apple-touch|rho-logo).*\.(svg|png|ico)$', f): shutil.copy(os.path.join(SITE, f), out)
    open(os.path.join(out, '404.html'), 'w', encoding='utf-8').write(finish(open(os.path.join(SITE, '404.html'), encoding='utf-8').read()))
metres = 0
for i, (name, path, label, sec, desc, parts) in enumerate(R):
    title = ('rhö interior' if name in ('welcome', 'home') else label + ' | rhö interior')
    main = screens(i) if parts else read('pages', name + '.html')
    prev, nxt = R[i - 1] if i > 1 else None, R[i + 1] if parts and i + 1 < len(R) else None
    data = (f' data-prev="{prev[1]}#{prev[5][-1][1]}" data-prev-name="{prev[5][-1][2]}"' if prev else '') + (f' data-next="{nxt[1]}" data-next-name="{nxt[2]}"' if nxt else '')
    h = shell
    for k, v in {'HOME': ' data-home' if name == 'welcome' else '', 'BODY': f' class="{"stacked" if parts else "welcome"}"{data}', 'FROM': str(metres),
                 'SOLID': '' if 'screen--bleed' in main.split('>')[0] else ' is-solid', 'STACK': ' class="stack" tabindex="-1"' if parts else '',
                 'STORY': '<script src="/js/story.js"></script>\n' if 'data-field' in main else '',
                 'TITLE': title, 'DESC': desc, 'PATH': path, 'MAIN': main}.items(): h = h.replace('{{' + k + '}}', v)
    if sec: h = h.replace(f'    <a href="/{sec}/">', f'    <a href="/{sec}/" aria-current="page">', 1)
    metres += len(parts)
    f = os.path.join(out, path.strip('/'), 'index.html'); os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w', encoding='utf-8').write(finish(h))
if demo:   # preview links people may still have open
    for old, new in MOVED.items():
        d = os.path.join(out, old); os.makedirs(d, exist_ok=True); u = base + new
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(f'<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url={u}"><title>rhö interior</title><a href="{u}">Continue</a>')
else:
    open(os.path.join(SITE, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>https://rhointerior.com{p[1]}</loc></url>\n' for p in R) + '</urlset>\n')
