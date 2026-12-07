#!/usr/bin/env python3
"""Check generated navigation, assets, evidence distinctions, and CV consistency."""
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urlsplit, unquote
from bs4 import BeautifulSoup
import fitz

ROOT=Path(__file__).resolve().parents[1]
pages=[ROOT/'index.html',ROOT/'404.html']
pages += [p for d in ['work','about','contact','notes','cv','experience'] for p in (ROOT/d).rglob('*.html')]
errors=[]
external=set()
soups={p:BeautifulSoup(p.read_text(),'html.parser') for p in pages}
for path,s in soups.items():
    if len(s.select('h1'))!=1:errors.append(f'{path.relative_to(ROOT)}: expected one h1')
    if not s.select_one('main#main[tabindex="-1"]'):errors.append(f'{path}: missing keyboard destination')
    ids=[n['id'] for n in s.select('[id]')]
    if len(ids)!=len(set(ids)):errors.append(f'{path}: duplicate ids')
    for node in s.select('a[href],img[src],script[src],link[href],source[srcset]'):
        attr='src' if node.name in ['img','script'] else 'srcset' if node.name=='source' else 'href'
        url=node.get(attr,'')
        split=urlsplit(url)
        if split.scheme or split.netloc:
            if split.scheme in ['http','https'] and node.name=='a':external.add(url)
            continue
        target=(path.parent/unquote(split.path)).resolve() if split.path else path
        if target.is_dir():target=target/'index.html'
        if not target.exists():errors.append(f'{path.relative_to(ROOT)}: missing {url}')
        elif split.fragment and target.suffix=='.html':
            ts=soups.get(target) or BeautifulSoup(target.read_text(),'html.parser')
            if not ts.find(id=unquote(split.fragment)):errors.append(f'{path}: missing fragment {url}')
    for i in s.select('img'):
        if 'alt' not in i.attrs:errors.append(f'{path}: image without alt')
    for a in s.select('a[download]'):
        if 'Dawit_Feleke_CV.pdf' not in a['href']:errors.append(f'{path}: unexpected CV download target')
    body=s.select_one('main').get_text(' ',strip=True)
    if "Bachelor's degree in Marketing" in body:errors.append(f'{path}: outdated education')
    if 'YOUR_ACCESS_KEY' in str(s):errors.append(f'{path}: unconfigured form')
    if any(term in body for term in ['Android user management','Daily Pulse','Akilla']):errors.append(f'{path}: retired project or old Aquila spelling')
    if s.select_one('.brand small').get_text()!='Product × Delivery':errors.append(f'{path}: incorrect positioning')
    if s.select_one('.brand strong').get_text()!='Dawit A. Feleke':errors.append(f'{path}: incorrect display name')

pdf=ROOT/'assets/Dawit_Feleke_CV.pdf'
output=ROOT/'output/pdf/Dawit_Feleke_CV.pdf'
assert pdf.read_bytes()==output.read_bytes(),'Downloaded PDF differs from output artifact'
doc=fitz.open(pdf)
assert len(doc)==2,'CV must have two pages'
def norm(text):return re.sub(r'\s+',' ',text).strip().casefold()
pdftext=norm(' '.join(page.get_text() for page in doc))
cvtext=norm(soups[ROOT/'cv/index.html'].select_one('#cv-text').get_text(' ',strip=True))
r=json.loads((ROOT/'content/resume.json').read_text())
strings=[r['name'],r['headline'],r['summary'],r['languages'],r['additional'],r['education']['institution'],r['education']['studies'],r['education']['dates']]
for skill in r['skills']:strings.extend([skill['category'],skill['items']])
for job in r['experience']:strings.extend([job['title'],job['company'],job['dates']]+job['bullets'])
for project in r['projects']:strings.extend([project['name'],project['role'],project['text']])
for text in strings:
    if norm(text) not in pdftext:errors.append('CV PDF lacks source text: '+text[:80])
    if norm(text) not in cvtext:errors.append('CV accessible text lacks source text: '+text[:80])
for i,page in enumerate(doc):
    expected=page.get_pixmap(matrix=fitz.Matrix(2,2),alpha=False).tobytes('png')
    actual=(ROOT/f'assets/cv/page-{i+1}.png').read_bytes()
    if expected!=actual:errors.append(f'CV preview {i+1} does not match current PDF render')

projects=json.loads((ROOT/'content/projects.json').read_text())
by_slug={p['slug']:p for p in projects}
assert not {'android-user-management','eaglepoint-tracker'} & set(by_slug),'Retired projects still featured'
assert by_slug['akilla']['image']=='aquila'
assert by_slug['next-level-marketing']['image']=='next-level-marketing'
assert any(l['url']=='https://nlmarketing.net/' for l in by_slug['next-level-marketing']['links'])
assert 'Local MVP' in by_slug['pinnacle-ai']['status']
assert 'Completed studies' in r['education']['studies'] and 'Bachelor' not in r['education']['studies']
assert len(projects)==6
design=json.loads((ROOT/'docs/design-reference.json').read_text())
home=soups[ROOT/'index.html']
assert home.select_one('.hero-intro[href="#experience"]'), 'Homepage needs a direct path to the experience story'
assert home.select_one('.site-nav a[href$="work/"]'), 'Projects must stay one click away in the navigation'
assert len(soups[ROOT/'work/index.html'].select('[data-project]'))==len(projects), 'Project archive is incomplete'

# Motion must be optional: content visible without JS and for reduced-motion visitors.
css=(ROOT/'style.css').read_text()
js=(ROOT/'assets/js/main.js').read_text()
for rule in re.findall(r'([^{}]+)\{[^{}]*opacity:\s*0[;\s}]',css):
    for selector in rule.split(','):
        selector=selector.strip()
        if selector.startswith('@') or 'cursor-pill' in selector or 'zoom-hint' in selector or 'thread-dot' in selector or 'is-out' in selector or selector in ['from','0%']:continue  # decorative, aria-hidden hover labels
        if not selector.startswith('html.motion'):errors.append(f'style.css hides content outside html.motion: {selector}')
if '@media (prefers-reduced-motion: reduce)' not in css:errors.append('style.css lacks a reduced-motion block')
if 'window.__motion = true' not in js:errors.append('main.js must confirm motion so the head fallback keeps content visible')
for path,s in soups.items():
    boot=s.select_one('head script[data-motion-boot]')
    if not boot or 'prefers-reduced-motion' not in boot.get_text() or '__motion' not in boot.get_text():errors.append(f'{path.relative_to(ROOT)}: missing motion bootstrap with fallback')
    if not s.select_one('link[href*="/fonts/base.css"]') or s.select_one('link[href*="fonts.googleapis.com"]'):errors.append(f'{path.relative_to(ROOT)}: missing type system fonts')
# Experience pages: one per role, every theme readable (WCAG AA 4.5:1 for text colours).
def lum(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[v/12.92 if v<=.03928 else ((v+.055)/1.055)**2.4 for v in c]
    return .2126*c[0]+.7152*c[1]+.0722*c[2]
def contrast(a,b):
    la,lb=sorted([lum(a),lum(b)],reverse=True);return (la+.05)/(lb+.05)
experience=json.loads((ROOT/'content/experience.json').read_text())
for x in experience:
    page=ROOT/'experience'/x['slug']/'index.html'
    if not page.exists():errors.append(f'missing experience page {x["slug"]}');continue
    xs=BeautifulSoup(page.read_text(),'html.parser')
    if not xs.select_one(f'link[data-theme-font][href*="chapter-{x["slug"]}.css"]'):errors.append(f'{x["slug"]}: theme display font not loaded')
    t=x['theme']
    for fg in ['ink','muted','accent_text']:
        for bg in ['bg','surface']:
            r=contrast(t[fg],t[bg])
            if r<4.5:errors.append(f'{x["slug"]}: {fg} on {bg} contrast {r:.2f} < 4.5')
chapters=home.select('.xp-chapters .xp-chapter')
if [c['id'] for c in chapters]!=['xp-'+x['slug'] for x in experience]:errors.append('index.html: experience chapters should follow the hero, one per role, in order')
for c,x in zip(chapters,experience):
    if not c.select_one(f'a.xp-open[href$="experience/{x["slug"]}/"]'):errors.append(f'index.html: chapter {x["slug"]} lacks a link to its page')
first_after_hero=home.select_one('.company-strip').find_next_sibling('section')
if not first_after_hero or 'xp-chapters' not in first_after_hero.get('class',[]):errors.append('index.html: experience chapters must come straight after the hero')
if len(soups[ROOT/'about/index.html'].select('.timeline-row .row-link'))!=len(experience):errors.append('about: every timeline role should link to its page')
names=[n['style'] for n in home.select('[style*="view-transition-name"]')]
if len(names)!=len(set(names)):errors.append('index.html: duplicate view-transition names')

report={'pages':len(pages),'external_links':sorted(external),'cv_pages':len(doc),'cv_sha256':hashlib.sha256(pdf.read_bytes()).hexdigest(),'errors':errors}
(ROOT/'docs/check-results.json').write_text(json.dumps(report,indent=2)+'\n')
if errors:
    raise SystemExit('\n'.join(errors))
print(f'Passed: {len(pages)} HTML pages, local links and fragments, assets, six projects, corrected identity and positioning, PDF text, and exact CV preview renders')
