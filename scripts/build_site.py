#!/usr/bin/env python3
"""Update portfolio information inside the existing live-site UI templates."""
import copy
import re
from datetime import date
import html
import json
from pathlib import Path
from bs4 import BeautifulSoup

ROOT=Path(__file__).resolve().parents[1]
TEMPLATES=ROOT/'content/templates'
PROJECTS=json.loads((ROOT/'content/projects.json').read_text())
RESUME=json.loads((ROOT/'content/resume.json').read_text())
ARCHIVE=json.loads((ROOT/'content/archive.json').read_text())
COPY=json.loads((ROOT/'content/site.json').read_text())
EXPERIENCE=json.loads((ROOT/'content/experience.json').read_text())
XP_BY_COMPANY={x['company']:x for x in EXPERIENCE}
e=html.escape
VERSION='20261223-open3'  # cache-bust token: bump it (with assets/js) when styles or scripts change
PAGER_VERSION='20261223-open3'
XP_CSS='20261223-open3'  # experience.css and themed.css: bump when either changes
# Fonts are served from our own domain (assets/fonts, made by scripts/fetch_fonts.py): no third-party connection before first paint.
FONT_PRELOAD=['geist-300-700-normal','geist-mono-400-normal']
# Runs before first paint: html.motion enables the hidden "before" states of
# animations. If main.js has not confirmed within 8s, motion is switched off so content can never
# stay hidden; main.js switches it back on if it arrives later (slow connections).
MOTION_BOOT="(function(d){d.classList.add('js');if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add('motion');setTimeout(function(){if(!window.__motion)d.classList.remove('motion')},8000)})(document.documentElement);"
SPECULATION='{"prefetch":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}'
ARROW='<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M7 4h9v9M16 4 5 15"/></svg>'
NEXT='<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h11M11 5l5 5-5 5"/></svg>'
DATES={'pinnacle-ai':'2024–2026','akilla':'2024–2026','future-quest':'2022–2024','hr-management':'Team project','frame-by-frame':'2026','next-level-marketing':'2026–Present'}
CATEGORIES={'pinnacle-ai':'applications systems technology','akilla':'applications systems technology ai','future-quest':'applications technology','hr-management':'applications systems technology','frame-by-frame':'websites technology','next-level-marketing':'websites technology'}
SKILLS=[
 ('Product planning','Translate user and business needs into workflows and delivery scope.',['Requirements analysis','User journey mapping','Launch coordination'], 'future-quest'),
 ('Working with users','Bring practical client-service experience into product decisions.',['Student and client consultations','Stakeholder communication','Workflow definition'], 'future-quest'),
 ('Cross-functional delivery','Coordinate design and engineering while contributing to development and testing.',['Scope and team coordination','Application testing','Internal tool adoption'], 'pinnacle-ai'),
 ('AI operations','Connect dataset delivery requirements to internal product workflows.',['Client intake analysis','Dataset operations','Aquila product design and code'], 'akilla')]



def parse(name):return BeautifulSoup((TEMPLATES/name).read_text(),'html.parser')
def frag(raw):return BeautifulSoup(raw,'html.parser')
def replace_html(node,raw):
 node.clear()
 for n in list(frag(raw).contents):node.append(n)
def set_text(s,selector,text):
 node=s.select_one(selector)
 if node:node.string=text



# Headway's archive results on a split-flap board (assets/css/board.css; motion in
# assets/js/graphics.js). It stands in for the old Headway photo wherever that appeared.
HEADWAY_PHOTO='/assets/images/headway/headway-consulting.jpg'
HEADWAY_RESULTS=next(ev['board'] for x in EXPERIENCE for ev in x['evidence'] if ev.get('board'))
def results_board(items=None):
 from experience_graphics import flaps
 items=items or HEADWAY_RESULTS
 fig,cap=items[0]
 return (f'<span class="xp-board" data-results="{e(json.dumps(items))}" aria-hidden="true"><span class="xp-board-in">'
         f'<span class="xp-board-head"><span>Headway · Results</span><span class="xp-board-count">1 / {len(items)}</span></span>'
         f'<span class="xp-board-figure g-board">{flaps(fig,4)}</span><span class="xp-board-caption">{e(cap)}</span>'
         f'</span></span>')
def swap_headway_photo(s):
 for img in s.select(f'img[src="{HEADWAY_PHOTO}"]'):
  gallery=img.find_parent('figure')
  if gallery and gallery.find_parent(class_='case-gallery'):gallery.decompose();continue
  label=', '.join(c.lower() if f.startswith('YR') else f'{f} {c.lower()}' for f,c in HEADWAY_RESULTS)
  board=frag(results_board().replace('aria-hidden="true"',f'role="img" aria-label="Headway results: {e(label)}"',1))
  img.replace_with(board)
 if s.select_one('.g-flap') and not s.select_one('link[href^="/assets/css/board.css"]'):
  s.head.append(frag('<link rel="stylesheet" href="/assets/css/board.css?v=20261223-open3">'))

# Photos are served as resized WebP copies (assets/images/_opt) so the browser downloads only
# the size it will actually show; the original JPEG/PNG stays for links and social previews.
OPT=ROOT/'assets/images/_opt'
_opt_cache={}
def opt_variants(src):
 if src in _opt_cache:return _opt_cache[src]
 from PIL import Image,ImageOps
 file=ROOT/src.lstrip('/')
 out=[]
 if file.suffix.lower() in ('.jpg','.jpeg','.png') and file.is_file():
  with Image.open(file) as im:
   im=ImageOps.exif_transpose(im)
   im=im.convert('RGBA' if im.mode in ('RGBA','LA','P') else 'RGB')
   W=im.width
   backdrop='/backdrops/' in src  # large soft textures: bigger sizes and higher quality so they stay crisp on retina screens
   for w in sorted({min(w,W) for w in ((480,960,1600,1920) if backdrop else (96,480,960,1280,1600))}):
    name=f'{file.parent.name}-{file.stem}-{"hd-" if backdrop else ""}{w}.webp'
    dest=OPT/name
    if not dest.exists() or dest.stat().st_mtime<file.stat().st_mtime:
     OPT.mkdir(parents=True,exist_ok=True)
     im.resize((w,round(im.height*w/W)),Image.LANCZOS).save(dest,'WEBP',quality=82 if backdrop else 74,method=6)
    out.append((w,'/assets/images/_opt/'+name))
 _opt_cache[src]=out
 return out
def optimize_images(s):
 for img in s.select('img[src^="/assets/images/"]'):
  variants=opt_variants(img['src'])
  if not variants:continue
  small=img.get('width','').isdigit() and int(img['width'])<=64
  if small:
   img['src']=variants[0][1];continue
  if img.find_parent(class_='xp-backdrop') and img.find_parent(class_='xp-chapter'):
   # Chapter backdrops: a small file shows at once (so a slow connection never leaves the chapter bare),
   # and pager.js swaps in the sharp srcset for the chapter being read and the next one.
   img['src']=variants[0][1]
   img['data-hd']=', '.join(f'{u} {w}w' for w,u in variants if w>=960)
   img['fetchpriority']='low'
   if img.get('loading')=='lazy':del img['loading']
   continue
  if img.find_parent(class_='xp-backdrop'):
   # Role and case-study heroes: one backdrop above the fold, so it gets the sharp srcset straight away.
   wide=[v for v in variants if v[0]>=960] or variants
   img['src']=wide[0][1];img['srcset']=', '.join(f'{u} {w}w' for w,u in wide);img['sizes']='100vw'
   img.attrs.pop('loading',None)
   continue
  portrait='portrait' in img['src']
  variants=[v for v in variants if v[0]>=480] or variants
  img['src']=next((u for w,u in variants if w>=960),variants[-1][1])
  img['srcset']=', '.join(f'{u} {w}w' for w,u in variants)
  if not img.get('sizes'):
   fallback='100vw' if img.find_parent(class_='xp-chapter') else '(max-width: 720px) 100vw, 60vw'
   # "auto" lets the browser pick by the rendered width of a lazy image; older browsers use the fallback.
   img['sizes']='(max-width: 720px) 100vw, 360px' if portrait else ('auto, '+fallback if img.get('loading')=='lazy' else fallback)

def finalize(s,path,title,description,active=''):
 swap_headway_photo(s)
 optimize_images(s)
 s.title.string=title+' | '+RESUME['name']
 s.select_one('meta[name=description]')['content']=description
 route='' if path=='index.html' else path.removesuffix('index.html')
 for selector,content in [('meta[property="og:title"]',title+' | Dawit Feleke'),('meta[property="og:description"]',description),('meta[property="og:url"]','https://dawitfeleke.com/'+route),('meta[name="twitter:title"]',title+' | Dawit Feleke'),('meta[name="twitter:description"]',description)]:
  node=s.select_one(selector)
  if node:node['content']=content
 s.select_one('link[rel=canonical]')['href']='https://dawitfeleke.com/'+route
 project=next((p for p in PROJECTS if route=='work/'+p['slug']+'/'),None)
 image_url='https://dawitfeleke.com/assets/images/dawit-portrait-960.jpg'
 if project and project.get('image'):image_url='https://dawitfeleke.com/assets/images/projects/'+project['image']+'.webp'
 for node in s.select('meta[property="og:image"],meta[name="twitter:image"]'):node['content']=image_url
 for node in s.select('script[type="application/ld+json"]'):node.decompose()
 ld=s.new_tag('script',type='application/ld+json');ld.string=json.dumps({'@context':'https://schema.org','@type':'Person','name':RESUME['full_name'],'alternateName':RESUME['name'],'url':'https://dawitfeleke.com','sameAs':[RESUME['github'],RESUME['linkedin']]});s.head.append(ld)
 set_text(s,'.brand small',COPY['brand'])
 for text in list(s.find_all(string=True)):
  if 'Dawit Feleke' in text:text.replace_with(str(text).replace('Dawit Feleke',RESUME['name']))
 for node in s.find_all(True):
  for attr in ['content','alt','aria-label','title']:
   if node.get(attr):node[attr]=node[attr].replace('Dawit Feleke',RESUME['name'])
 nav=s.select_one('.site-nav')
 for a in nav.select('a'):
  a.attrs.pop('aria-current',None)
  if a['href']=='/work/':a.string='Projects'
  if a['href']=='/notes/':a.string='More'
  if 'nav-cv' in a.get('class',[]):
   replace_html(a,'Download CV '+ARROW);a['download']='Dawit_Feleke_CV.pdf';a.attrs.pop('target',None)
  if a.get('href')==active:a['aria-current']='page'
 if not s.select_one('.header-cv'):
  toggle=s.select_one('.nav-toggle')
  toggle.insert_before(frag('<a class="header-cv" href="/assets/Dawit_Feleke_CV.pdf" download="Dawit_Feleke_CV.pdf" aria-label="Download CV (PDF)">CV <span aria-hidden="true">↓</span></a>'))
 set_text(s,'.footer-note',COPY['footer'])
 for block in s.select('.contact-cta'):
  replace_html(block.select_one('.kicker'),'<span class="status-dot" aria-hidden="true"></span> Open to product management opportunities')
  replace_html(block.select_one('h2'),"Let’s improve<br><em>the product experience.</em>")
 for main in s.select('main'):main['tabindex']='-1'
 for node in s.select('link[rel=preconnect][href*="fonts."]'):node.decompose()
 for node in s.select('link[href*="fonts.googleapis.com/css2"]:not([data-theme-font])'):
  node['href']=f'/assets/fonts/base.css?v={VERSION}'
  for name in reversed(FONT_PRELOAD):node.insert_before(frag(f'<link rel="preload" href="/assets/fonts/{name}.woff2" as="font" type="font/woff2" crossorigin>'))
 if not s.select_one('script[data-motion-boot]'):
  boot=s.new_tag('script',attrs={'data-motion-boot':''});boot.string=MOTION_BOOT;s.head.insert(0,boot)
 if not s.select_one('script[type=speculationrules]'):
  rules=s.new_tag('script',type='speculationrules');rules.string=SPECULATION;s.head.append(rules)
 # Refresh locally cached assets after a design revision.
 for node in s.select('link[href],script[src]'):
  attr='href' if node.name=='link' else 'src'
  if node.get(attr,'').startswith(('/style.css','/assets/js/main.js')):
   version=PAGER_VERSION if path=='index.html' and attr=='src' else VERSION
   node[attr]=node[attr].split('?')[0]+f'?v={version}'
 if s.select_one('script[src*="/assets/js/main.js"]'):
  # The module chain (main -> graphics, pager) is fetched in parallel instead of one hop at a time.
  for name in ['graphics']+(['pager'] if path=='index.html' else []):
   version=PAGER_VERSION if name=='pager' else VERSION
   s.head.append(frag(f'<link rel="modulepreload" href="/assets/js/{name}.js?v={version}">'))
 prefix='../'*len(Path(path).parent.parts)
 for node in s.select('[href],[src],[srcset]'):
  for attr in ['href','src','srcset']:
   v=node.get(attr)
   if v and v.startswith('/') and not v.startswith('//'):node[attr]=v.replace('/',prefix,1).replace(', /',', '+prefix) if v!='/' else (prefix or './')
 out=ROOT/path;out.parent.mkdir(parents=True,exist_ok=True);out.write_text(str(s))


def status_kind(status):
 t=status.lower()
 if 'live' in t:return 'live'
 if 'internal' in t:return 'internal'
 if 'mvp' in t or 'development' in t:return 'building'
 return 'source'


def status_badge(status):
 return f'<span class="status-badge status-{status_kind(status)}"><span aria-hidden="true"></span>{e(status)}</span>'


def card(p,index):
 if p.get('image'):
  visual=f'<img src="/assets/images/projects/{p["image"]}.webp" alt="{e(p["image_alt"])}" loading="lazy" decoding="async" style="view-transition-name:project-{p["slug"]}">'
 else:
  label={'akilla':'Aquila','hr-management':'HR API','next-level-marketing':'Next Level'}.get(p['slug'],p['title'])
  visual=f'<div class="type-cover"><span>{e(p["organization"])}</span><strong>{e(label)}</strong></div>'
 stack=' · '.join(p['stack'][:4]) if p['slug']!='akilla' else 'Code contribution · product design · AI dataset operations'
 scope={'pinnacle-ai':'Co-developed and tested with the Pinnacle AI team.','akilla':'Contributed code and product design with the team.','future-quest':'Co-developed and tested; led the product through launch.','hr-management':'Co-developed with team members.','frame-by-frame':'Independent design, development, and launch.','next-level-marketing':'Developed and launched the company website.'}[p['slug']]
 return f'<article class="project-card project-card-standard reveal" data-project data-category="{CATEGORIES[p["slug"]]}"><a href="/work/{p["slug"]}/" aria-label="View {e(p["title"])} case study"><div class="project-media">{visual}<span class="project-index">{index:02d}</span></div><div class="project-card-copy"><p>{e(p["category"])}<span>{DATES[p["slug"]]}</span></p><h3>{e(p["title"])}</h3>{status_badge(p["status"])}<span class="card-action">View case study {NEXT}</span></div></a></article>'


MONTHS='January February March April May June July August September October November December'.split()
def month_span(dates,now):
 """'May 2024 - April 2026' -> (start month, end month, current); months counted as year*12+index."""
 a,b=re.split(r'\s*[–-]\s*',dates.strip(),maxsplit=1)
 def at(t,end):
  if t in ('Present','Now'):return now
  *m,y=t.split();return int(y)*12+(MONTHS.index(m[0])+end if m else 12*end)
 return min(at(a,0),now-1),min(at(b,1),now),b.strip() in ('Present','Now')

WH_MARK={'Next Level Marketing and Communications':'is-next-level','Bana Records':'is-bana','Wyzsza Szkola Gospodarki':'is-wsg','Cambridge Academy':'is-cambridge',
 'U.S. Embassy in Ethiopia':'is-plain','EthioBallers':'is-contain has-ring','Pinnacle AI':'is-contain is-pinnacle has-ring'}
CAP='<span class="wh-cap"></span>';ODD=' class="wh-odd"'
WH_ALSO={'Frame by Frame':('/work/frame-by-frame/','Website project · 2026'),'U.S. Embassy in Ethiopia':('/work/carlos-documentary/','Documentary venue')}
def company_history(s):
 """Career ledger: one row per role on a shared time axis, plus the organisations without a role."""
 today=date.today();now=today.year*12+today.month
 orgs=[(li['aria-label'],li.select_one('img')) for li in s.select('.company-list > li')]
 logos={name:img['src'] for name,img in orgs if img}
 jobs=experience_jobs()
 rows=[]
 for i,(x,job) in enumerate(jobs):
  a,b,cur=month_span(job['dates'],now);rows.append((a,b,cur,i,x,job))
 start=min(r[0]//12 for r in rows)*12;span=now-start
 pos=lambda m:round((m-start)/span,4)
 def mark(name,x=None):
  if name in logos:
   return f'<span class="wh-mark {WH_MARK.get(name,"")}"><img src="{logos[name]}" alt="" width="32" height="32" decoding="async" loading="lazy"></span>'
  if x:
   t,f=x['theme'],x['font']
   style=f'--mk-bg:{t["bg"]};--mk-ink:{t["ink"]};--mk-ring:{t["accent"]};--mk-font:{f["display"]};--mk-w:{f["weight"]};--mk-st:{f.get("style","normal")}'
  else:style="--mk-bg:var(--ink);--mk-ink:#fff;--mk-ring:var(--ink);--mk-font:var(--font-serif);--mk-w:400;--mk-st:italic"
  return f'<span class="wh-mark is-mono" style="{e(style)}" aria-hidden="true">{e(name[0])}</span>'
 items=''
 for a,b,cur,i,x,job in sorted(rows,key=lambda r:(-r[0],-r[1],r[3])):
  name=x['company'];label=x.get('short',name)
  y0,y1=a//12,(b-1)//12
  years=str(y0) if y0==y1 and not cur else f'{y0}<span aria-hidden="true">–</span><span class="sr-only"> to </span>'+('<b>Now</b>' if cur else str(y1))
  items+=(f'<li class="wh-row{" is-current" if cur else ""}" style="--s:{pos(a)};--e:{pos(b)};--c:{x["theme"]["accent"]}"><a class="wh-link" href="#xp-{x["slug"]}">'
          f'{mark(name,x)}<span class="wh-name">{e(label)}</span><span class="sr-only">, </span><span class="wh-role">{e(job["title"])}</span><span class="sr-only">, </span>'
          f'<span class="wh-dates">{years}</span><span class="wh-track" aria-hidden="true"><span class="wh-bar"></span>{CAP if cur else ""}</span>'
          f'<span class="wh-go" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M10 4v11M5 10l5 5 5-5"/></svg></span>'
          f'<span class="sr-only">.{" Current role." if cur else ""} Jump to role {i+1:02d} of {len(jobs):02d}.</span></a></li>')
 years=list(range(start//12,today.year+1))
 scale=''.join(f'<span style="--x:{pos(y*12)}"{ODD if (y-years[0])%2 else ""}>{y}</span>' for y in years if (now-y*12)/span>=.06)
 also=''
 for name,_ in orgs:
  if name in {x['company'] for x,_ in jobs}:continue
  inner=f'{mark(name)}<span class="wh-also-text"><span class="wh-also-name">{e(name)}</span>'
  if name in WH_ALSO:
   href,note=WH_ALSO[name];also+=f'<li><a class="wh-also-item" href="{href}">{inner}<span class="sr-only">, </span><small>{e(note)}</small></span></a></li>'
  else:also+=f'<li><span class="wh-also-item">{inner}</span></span></li>'
 counts=[sum(1 for a,b,*_ in rows if a<=start+i<b) for i in range(span)]
 peak=max(counts);peak_years=sorted({(start+i)//12 for i,c in enumerate(counts) if c==peak})
 peak_text=f'{peak_years[0]}' if len(peak_years)==1 else f'{peak_years[0]}–{peak_years[-1]}'
 load=''.join(f'<i style="--h:{c/peak:.3f}"></i>' for c in counts)
 body=(f'<div class="wh-head"><h2 id="company-heading">Companies &amp; organizations <em>I’ve worked with</em></h2>'
       f'<p class="wh-meta">{len(rows)} roles · {len(orgs)} organizations · {start//12}–Now</p><button class="wh-replay" type="button" hidden>Replay <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10a6 6 0 1 0 2-4.5M4 3v3.5h3.5"/></svg></button></div>'
       f'<div class="wh-chart" data-span="{span}" data-y0="{start//12}" style="--yr:{round(12/span*100,4)}%"><div class="wh-axis" aria-hidden="true"><span class="wh-scale">{scale}</span><span class="wh-now">Now</span></div>'
       f'<div class="wh-load"><p class="wh-load-label">Roles at once <b>· peak {peak} in {peak_text}</b></p><div class="wh-load-bars" aria-hidden="true">{load}<span class="wh-load-cover"></span></div></div>'
       f'<div class="wh-play" aria-hidden="true"><span class="wh-play-line"></span><span class="wh-play-chip"></span></div>'
       f'<ol class="wh-list" aria-label="Roles, most recent first">{items}</ol></div>'
       f'<div class="wh-also"><p class="wh-also-label" id="wh-also-label">Also worked with</p><ul class="wh-also-list" aria-labelledby="wh-also-label">{also}</ul></div>')
 replace_html(s.select_one('.company-strip > .shell'),body)


def home():
 s=parse('home.html')
 set_text(s,'.hero-copy .kicker','Product planning & delivery')
 for node in s.select('.home-hero .reveal'):node['class'].remove('reveal')
 # Workflow thread: the positioning line drawn across the hero (decorative; the intro copy says it in words).
 thread_d='M 48 240 C 140 240, 210 150, 300 150 C 420 150, 470 225, 600 225 C 730 225, 790 110, 900 110 C 1010 110, 1080 220, 1152 220'
 stops=[('4%','57.1%','User needs','is-start'),('25%','35.7%','Business workflow','is-above'),('75%','26.2%','Software delivery','is-above'),('96%','52.4%','Launch & adoption','is-end')]
 nodes=''.join(f'<span class="thread-node" style="--x:{x};--y:{y};--i:{i}"></span><span class="thread-label {c}" style="--x:{x};--y:{y};--i:{i}">{e(t)}</span>' for i,(x,y,t,c) in enumerate(stops))
 s.select_one('.hero-stage').insert(0,frag(f'<div class="hero-thread" aria-hidden="true"><svg viewBox="0 0 1200 420" preserveAspectRatio="none"><path class="thread-ghost" d="{thread_d}"/><path class="thread-line" d="{thread_d}" pathLength="1"/></svg>{nodes}<span class="thread-dot"></span></div>'))
 name_words=(RESUME['name']+'.').split()
 replace_html(s.select_one('.hero-copy h1'),' '.join(f'<span class="word"><span style="--w:{i}">{e(w)}</span></span>' for i,w in enumerate(name_words)))
 replace_html(s.select_one('.hero-intro > span:last-child'),'View experience')
 # Narrated thread: the italic phrase follows the dot along the workflow line (static at rest).
 s.select_one('.hero-copy h1').insert_after(frag('<div class="hero-narration"><p class="hero-narr">I stay close to <em data-stage>user needs</em><span class="sr-only">, business workflows, software delivery, and launch and adoption</span>.</p><div class="hero-rail" aria-hidden="true"><ol><li class="is-on"><i></i>Needs</li><li><i></i>Workflow</li><li><i></i>Delivery</li><li><i></i>Launch</li></ol><span class="rail-dot"></span></div></div>'))
 company_history(s)
 metrics=s.select('.metrics-row > div')
 metrics[0].decompose();metrics[1].decompose()  # the front stays quiet: no capability blurbs under the hero
 s.select_one('.hero-intro')['href']='#experience'
 replace_html(s.select_one('.home-about h2'),'Understand the people.<br><em>Work through the details.</em>')
 for node in s.select('.home-about p:not(.kicker)'):node.decompose()
 health=COPY['health_outreach']
 health_section=frag(f'<section class="section health-outreach-preview" id="health-outreach"><div class="shell outreach-grid"><figure class="outreach-media reveal"><img src="/assets/images/community-outreach/berlin-group-bridge.jpg" alt="Multicultural outreach team together on a bridge" loading="lazy" decoding="async"></figure><div class="outreach-copy reveal"><p class="kicker">Community health experience</p><h2>{e(health["title"])}</h2><dl class="outreach-meta"><div><dt>Role</dt><dd>{e(health["role"])}</dd></div><div><dt>Context</dt><dd>{e(health["context"])}</dd></div></dl><p>{e(health["summary"])}</p><p>{e(health["connection"])}</p><a class="text-link" href="{e(health["route"])}">Read about the outreach program {NEXT}</a></div></div></section>')
 s.select_one('.home-about').insert_after(health_section)
 for node in s.select('.health-outreach-preview .kicker, .health-outreach-preview .outreach-copy > p'):node.decompose()
 replace_html(s.select_one('.capabilities-preview h2'),'Product work <em>in practice.</em>')
 for node,(title,desc,items,slug) in zip(s.select('.capability-dial'),SKILLS):
  set_text(node,'.dial-title',title);set_text(node,'.dial-content p',desc)
  replace_html(node.select_one('.dial-content ul'),''.join('<li>'+e(i)+'</li>' for i in items)+f'<li><a href="/work/{slug}/">See project evidence →</a></li>')
 # Experience chapters replace the three-row preview and follow the hero directly.
 s.select_one('.experience-preview').decompose()
 s.select_one('.selected-work').decompose()
 chapters,fonts=xp_chapters()
 s.select_one('.company-strip').insert_after(frag(chapters))
 for img in s.select('.xp-chapter img'):img.attrs.setdefault('loading','lazy')  # chapters sit far below the fold
 s.head.append(frag(f'<link rel="stylesheet" href="/assets/css/experience.css?v={XP_CSS}">'))
 s.select_one('.notes-preview .kicker').decompose();replace_html(s.select_one('.notes-preview h2'),'Other chapters <em>of the work.</em>')
 s.select_one('.notes-preview .section-head > p').decompose()
 finalize(s,'index.html','Product Management & Delivery','Dawit Feleke: product planning, user workflows, AI operations, and software delivery in Addis Ababa.')


def work():
 s=parse('work.html');set_text(s,'.page-hero .kicker','Product and technical work');replace_html(s.select_one('.page-hero h1'),'From needs <em>to delivery.</em>')
 s.select_one('.page-hero-grid > p:last-child').decompose()
 replace_html(s.select_one('.filter-bar'),''.join(f'<button type="button" data-filter="{v}" class="{"is-active" if v=="all" else ""}" aria-pressed="{str(v=="all").lower()}">{label}</button>' for v,label in [('all','All'),('applications','Applications'),('systems','Systems'),('websites','Websites'),('ai','AI & data')]))
 replace_html(s.select_one('.archive-grid'),''.join(card(p,i+1) for i,p in enumerate(PROJECTS)))
 grid=s.select_one('.archive-grid');grid.insert_after(frag('<div class="inline-actions"><a class="text-link" href="/notes/">Marketing, media & business archive '+NEXT+'</a></div>'))
 finalize(s,'work/index.html','Projects','Product and technical case studies by Dawit Feleke, including user journeys, individual contribution, and team delivery.','/work/')


def about():
 s=parse('about.html');replace_html(s.select_one('.about-hero h1'),'Built through<br><em>users & ownership.</em>')
 set_text(s,'.about-hero .page-lead','I bring product planning, client-facing service experience, and hands-on software contribution to teams building practical digital products.')
 bio=s.select_one('.biography-section .long-copy');actions=copy.deepcopy(bio.select_one('.inline-actions'))
 replace_html(bio,'<p>I led Future Quest from early development through launch, co-developed business systems with Pinnacle AI, and contributed code and product design to Aquila at Eagle Point AI. My work connects product planning, workflow definition, coordination, and hands-on delivery.</p><p>Running Headway’s education consultancy brought me close to student and institutional client journeys. At Eagle Point AI, I directed dataset operations and analyzed incoming client projects. During community health outreach at WSG University in Poland (2019-2021), I led an eight-person team from six countries, planned workshops, coordinated with clinics, and helped communicate public health information across language barriers.</p><p>I completed studies in Software Engineering and management-related subjects at WSG University in Bydgoszcz, Poland, from 2018 to 2021. I work in Amharic and English and am based in Addis Ababa.</p>')
 actions.select_one('a.button')['href']='/cv/';actions.select_one('a.text-link')['href']='/assets/Dawit_Feleke_Product_Portfolio.pdf';replace_html(actions.select_one('a.text-link'),'Product portfolio PDF '+ARROW);bio.append(actions)
 set_text(s,'.philosophy-section h2','Understand. Plan. Test. Deliver.')
 principles=[('Understand the workflow','Start with the people using the system and the business task it needs to support.'),('Build with the team','Contribute code and product design while keeping team responsibilities clear.'),('Test the application','Help check features and user journeys during development and delivery.'),('Own the handoff','Stay involved in launch, adoption, and communication around the product.'),('Work across disciplines','Use business and management experience to connect technical and non-technical teammates.')]
 for node,(title,desc) in zip(s.select('.principle'),principles):node.h3.string=title;node.p.string=desc
 set_text(s,'.full-experience h2','Product and delivery experience.')
 set_text(s,'.full-experience .section-head > p','Product responsibilities and software delivery, with official role titles and earlier experience.')
 timeline=s.select_one('.timeline');original=list(timeline.select('.timeline-row'));timeline.clear()
 for i,j in enumerate(RESUME['experience']):
  bullets=''.join('<li>'+e(b)+'</li>' for b in j['bullets'])
  timeline.append(frag(f'<article class="timeline-row reveal"><span class="timeline-number">{i+1:02d}</span><time>{e(j["dates"])}</time><div><h3>{e(j["title"])}</h3><p class="timeline-company">{e(j["company"])}</p><ul>{bullets}</ul></div></article>'))
 for row in original:
  company=row.select_one('.timeline-company').get_text()
  if company in ['Eagle Point AI','Pinnacle AI','Next Level Marketing and Communications','Future Quest','Headway Travel Firm']:continue
  row.select_one('.timeline-number').string=f'{len(timeline.select(".timeline-row"))+1:02d}';timeline.append(row)
 for row in timeline.select('.timeline-row'):
  x=XP_BY_COMPANY.get(row.select_one('.timeline-company').get_text(strip=True))
  if x:
   replace_html(row.h3,f'<a class="row-link" href="/experience/{x["slug"]}/">{e(row.h3.get_text(strip=True))}</a>');row['class']=row.get('class',[])+['is-linked']
   row.select_one('div').append(frag(f'<span class="row-swatch" aria-hidden="true" style="--sw-bg:{x["theme"]["bg"]};--sw-accent:{x["theme"]["accent"]}"></span>'))
 for node,(title,desc,items,slug) in zip(s.select('.capability-card'),SKILLS):
  node.h3.string=title;node.p.string=desc;replace_html(node.ul,''.join('<li>'+e(i)+'</li>' for i in items)+f'<li><a href="/work/{slug}/">Project evidence →</a></li>')
 tools=s.select_one('.tool-stack');replace_html(tools,'<p class="kicker">Verified skills & tools</p>'+''.join(f'<div><strong>{e(t["category"])}</strong><span>{e(t["items"])}</span></div>' for t in RESUME['skills']))
 finalize(s,'about/index.html','About & Experience','Dawit Feleke’s product delivery, AI operations, and completed WSG studies in Software Engineering and management-related subjects.','/about/')


def contact():
 s=parse('contact.html');set_text(s,'.page-lead',COPY['contact'])
 finalize(s,'contact/index.html','Contact','Contact Dawit Feleke about product management and delivery.','/contact/')


def case(p,index):
 s=parse('case.html');header=copy.deepcopy(s.select_one('.case-header'));main=s.main;main.clear();article=s.new_tag('article',attrs={'class':'case-study'});main.append(article)
 set_text(header,'.kicker',p['category']);set_text(header,'h1',p['title']);set_text(header,'.case-lead',p['summary'])
 values=[('Role',p['role']),('Period',p['period']),('Organization',p['organization']),('Status',p['status'])]
 replace_html(header.select_one('.project-meta'),''.join(f'<div><dt>{k}</dt><dd>{status_badge(v) if k=="Status" else e(v)}</dd></div>' for k,v in values));article.append(header)
 if p.get('image'):
  article.append(frag(f'<div class="shell case-hero reveal"><a class="zoom-trigger" href="/assets/images/projects/{p["image"]}.webp" aria-label="Open full-size screenshot: {e(p["image_alt"])}"><img src="/assets/images/projects/{p["image"]}.webp" alt="{e(p["image_alt"])}" fetchpriority="high" style="view-transition-name:project-{p["slug"]}"><span class="zoom-hint" aria-hidden="true">Enlarge</span></a><p class="kicker">{e(p["caption"])}</p></div>'))
 else:
  label={'akilla':'Aquila','hr-management':'HR API','next-level-marketing':'Next Level'}.get(p['slug'],p['title'])
  article.append(frag(f'<div class="shell case-hero reveal"><div class="case-type-cover"><span>{e(p["category"])}</span><strong>{e(label)}</strong><small>{e(p["organization"])}</small></div></div>'))
 article.append(frag(f'<section class="case-section case-section-tint"><div class="shell case-copy-grid reveal"><p class="kicker">01 · My contribution</p><p class="role-statement">{e(p["contribution"])}</p></div></section>'))
 for i,section in enumerate(p['sections']):
  body=''.join('<p>'+e(t)+'</p>' for t in section.get('paragraphs',[]))
  if section.get('bullets'):body+='<ul>'+''.join('<li>'+e(t)+'</li>' for t in section['bullets'])+'</ul>'
  article.append(frag(f'<section class="case-section {"case-section-tint" if i%2 else ""}"><div class="shell case-copy-grid reveal"><p class="kicker">{i+2:02d} · {e(section["title"])}</p><div class="long-copy">{body}</div></div></section>'))
 if p.get('gallery'):
  gallery=''.join(f'<figure class="reveal"><a class="zoom-trigger" href="/assets/images/projects/{g["image"]}.webp" aria-label="Open full-size screenshot: {e(g["alt"])}"><img src="/assets/images/projects/{g["image"]}.webp" alt="{e(g["alt"])}" loading="lazy" decoding="async"><span class="zoom-hint" aria-hidden="true">Enlarge</span></a><figcaption class="kicker">{e(g["caption"])}</figcaption></figure>' for g in p['gallery'])
  article.append(frag('<section class="case-gallery shell" aria-label="Project evidence">'+gallery+'</section>'))
 links=''.join(f'<a href="{e(l["url"] if l["url"].startswith("https://") else "/"+l["url"])}">{e(l["label"])} {ARROW}</a>' for l in p['links'])
 tools=''.join('<li>'+e(t)+'</li>' for t in p['stack'])
 article.append(frag(f'<section class="case-section case-details"><div class="shell details-grid reveal"><div><p class="kicker">Verified tools & methods</p><ul class="tool-list">{tools}</ul></div><div><p class="kicker">Related links & evidence</p><div class="related-links">{links}</div><p class="kicker">{e(p["evidence_note"])}</p></div></div></section>'))
 nextp=PROJECTS[(index+1)%len(PROJECTS)]
 article.append(frag(f'<a class="next-project" href="/work/{nextp["slug"]}/"><span class="shell"><small>Next project</small><strong>{e(nextp["title"])}</strong>{NEXT}</span></a>'))
 if p['slug'] in ROLE_FOR_CASE:theme_page(s,ROLE_FOR_CASE[p['slug']],'.case-header')
 finalize(s,f'work/{p["slug"]}/index.html',p['title'],p['summary'],'/work/')


def notes():
 s=parse('notes.html');set_text(s,'.page-hero .kicker','More experience');set_text(s,'.page-hero h1','Other chapters of the work.')
 s.select_one('.page-hero-grid > p:last-child').decompose()
 grid=''.join(f'<article class="project-card"><a href="/work/{p["slug"]}/"><div class="project-media"><img src="/{p["image"]}" alt="{e(p["image_alt"])}" loading="lazy"></div><div class="project-card-copy"><p>{e(p["category"])}</p><h3>{e(p["title"])}</h3><span class="card-action">Read case study {NEXT}</span></div></a></article>' for p in ARCHIVE)
 section=frag('<section class="section"><div class="shell"><div class="section-head"><div><p class="kicker">Secondary project archive</p><h2>Media, business & community work.</h2></div></div><div class="archive-grid">'+grid+'</div><div class="inline-actions"><a class="text-link" href="/assets/Dawit-A-Feleke-Portfolio.pdf">Earlier portfolio PDF '+ARROW+'</a><a class="text-link" href="https://www.instagram.com/dawits_memorylane/">Personal photography '+ARROW+'</a></div></div></section>')
 s.main.select_one('.contact-cta').insert_before(section)
 finalize(s,'notes/index.html','More Experience','Secondary archive of Dawit Feleke’s documentary, business, marketing, and community work.','/notes/')
 for p in ARCHIVE:
  a=parse('archive-'+p['slug']+'.html')
  a.select_one('.back-link')['href']='/notes/';set_text(a,'.back-link','Secondary archive /')
  nxt=a.select_one('.next-project')
  if nxt:nxt['href']='/notes/';set_text(nxt,'small','More background');set_text(nxt,'strong','Secondary archive')
  if p['slug'] in ROLE_FOR_CASE:theme_page(a,ROLE_FOR_CASE[p['slug']],'.case-header')
  finalize(a,f'work/{p["slug"]}/index.html',p['title'],p['summary'])


def cv():
 s=parse('contact.html');s.main.clear()
 r=RESUME
 header=f'<section class="page-hero"><div class="shell page-hero-grid"><p class="kicker">Product management CV</p><h1>Experience for<br><em>product delivery.</em></h1><p>Product planning, client and user workflows, cross-functional delivery, and hands-on software contribution.</p><div class="inline-actions"><a class="button button-dark" href="/assets/Dawit_Feleke_CV.pdf" download="Dawit_Feleke_CV.pdf">Download CV {ARROW}</a><a class="text-link" href="/assets/Dawit_Feleke_CV.pdf">Open PDF {ARROW}</a><a class="text-link" href="#cv-text">Read accessible text ↓</a></div></div></section>'
 s.main.append(frag(header))
 preview='<section class="section"><div class="shell"><div class="section-head"><div><p class="kicker">Preview of the downloadable PDF</p><h2>The CV.</h2></div></div><div class="cv-pages">'+''.join(f'<img src="/assets/cv/page-{i}.png" alt="CV page {i}; full accessible text follows below" width="1191" height="1684" loading="{("eager" if i==1 else "lazy")}">' for i in [1,2])+'</div></div></section>'
 s.main.append(frag(preview))
 text=f'<h2>{e(r["name"])}</h2><p>{e(r["headline"])}</p><p>{e(r["email"])} | {e(r["phone"])} | {e(r["location"])}</p><p><a href="{r["website"]}">dawitfeleke.com</a> | <a href="{r["github"]}">github.com/Dawitom3000</a> | <a href="{r["linkedin"]}">LinkedIn: dawit-feleke-991b0a288</a></p><h3>Summary</h3><p>{e(r["summary"])}</p><h3>Product and technical skills</h3>'
 text+=''.join(f'<p><strong>{e(t["category"])}:</strong> {e(t["items"])}</p>' for t in r['skills'])
 text+='<h3>Relevant experience</h3>'
 for j in r['experience']:
  text+=f'<article><h4>{e(j["title"])}</h4><p>{e(j["company"])} | {e(j["dates"])}'+(' | '+e(j['location']) if j['location'] else '')+'</p><ul>'+''.join('<li>'+e(b)+'</li>' for b in j['bullets'])+'</ul></article>'
 text+='<h3>Selected work</h3>'
 for p in r['projects']:
  text+=f'<article><h4>{e(p["name"])}</h4><p>{e(p["role"])}</p><p>{e(p["text"])}</p><a href="{p["url"]}">{e(p["url"].removeprefix("https://"))}</a></article>'
 ed=r['education'];text+=f'<h3>Education</h3><p><strong>{e(ed["institution"])}</strong> | {e(ed["dates"])}</p><p>{e(ed["studies"])}</p><h3>Languages & additional experience</h3><p>{e(r["languages"])}</p><p>{e(r["additional"])}</p>'
 s.main.append(frag('<section class="section"><div class="shell cv-accessible" id="cv-text">'+text+'</div></section>'))
 link=s.new_tag('link',rel='stylesheet',href='/assets/cv/cv.css');s.head.append(link)
 finalize(s,'cv/index.html','CV','Download and preview Dawit Feleke’s product management CV. The preview and accessible text match the PDF.')


def earlier_roles():
 """Earlier roles live in the About template's timeline, not in the CV source."""
 rows={}
 for row in parse('about.html').select('.timeline-row'):
  company=row.select_one('.timeline-company').get_text(strip=True)
  rows[company]={'title':row.h3.get_text(strip=True),'company':company,'dates':row.time.get_text(strip=True).replace('Now','Present'),'location':'','bullets':[row.select('p')[-1].get_text(strip=True)]}
 return rows


def xp_style(x):
 t=x['theme'];f=x['font']
 return ';'.join(f'--x-{k.replace("_","-")}:{v}' for k,v in t.items())+f";--x-display:{f['display']};--x-display-weight:{f['weight']};--x-tracking:{f['tracking']};--x-mono:{f['mono']};--x-display-style:{f.get('style','normal')}"


SCENES=('eagle-point-ai','pinnacle-ai','headway','carlos-thornten','wsg-community-outreach')
def backdrop_html(x):
 if x['slug'] in SCENES:return '<div class="xp-backdrop" aria-hidden="true" data-scene></div>'
 return f'<div class="xp-backdrop" aria-hidden="true"><img src="/assets/images/backdrops/{x["slug"]}.jpg" alt="" loading="lazy" decoding="async"></div>'

# Each case study a role page links to takes that role's theme (the links already live in experience.json).
ROLE_FOR_CASE={ev['url'].strip('/').split('/')[1]:x for x in EXPERIENCE for ev in x['evidence'] if ev['url'].startswith('/work/')}

def theme_page(s,x,hero):
 """Dress a page in a role's homepage-card theme: colours, display and mono faces, and the backdrop behind `hero`."""
 s.body['class']=s.body.get('class',[])+['xp-themed']
 s.body['style']=xp_style(x)
 s.head.append(frag(f'<link rel="stylesheet" data-theme-font href="/assets/fonts/chapter-{x["slug"]}.css?v={VERSION}">'))
 s.head.append(frag(f'<link rel="stylesheet" href="/assets/css/experience.css?v={XP_CSS}">'))
 s.head.append(frag(f'<link rel="stylesheet" href="/assets/css/themed.css?v={XP_CSS}">'))
 node=s.select_one(hero)
 node.insert(0,frag(f'<div class="xp-bd xp-{x["slug"]}" aria-hidden="true">{backdrop_html(x)}</div>'))


def xp_chapters():
 """The homepage story: each role arrives as its own full-screen chapter after the hero."""
 from experience_graphics import render
 jobs=experience_jobs();total=len(jobs);out=''
 for i,(x,job) in enumerate(jobs):
  short=x.get('short',x['company'])
  present='Present' in job['dates']
  facts=[('Location',job['location'])] if job['location'] else []
  if present:facts.append(('Status','Current role'))
  facts_html=''.join(f'<li><span>{k}</span>{e(v)}</li>' for k,v in facts)
  backdrop=backdrop_html(x)
  # main.js names this graphic when its card is opened, so only that one travels to the role page. Full-width graphics
  # (overlay pages) sit behind the text and must not: a named element is drawn above the whole page while it moves.
  morph='' if x['layout']=='overlay' else f' data-morph="xp-g-{x["slug"]}"'
  out+=(f'<article class="xp xp-chapter xp-{x["slug"]}" id="xp-{x["slug"]}" style="{xp_style(x)};--z:{i+1}" aria-labelledby="xp-{x["slug"]}-title">'
        f'{backdrop}'
        f'<div class="xp-hero xp-layout-{"stack" if x["slug"]=="carlos-thornten" else x["layout"]}"><div class="shell xp-hero-grid">'
        f'<div class="xp-hero-copy">'
        f'<h3 class="xp-title" id="xp-{x["slug"]}-title"><a class="xp-card-link" href="/experience/{x["slug"]}/">{e(job["title"])}</a></h3>'
        f'<p class="xp-org">{e(x["company"])} · {e(job["dates"])}</p>'
        f'<p class="xp-summary">{e(job["bullets"][0])}</p>'
        f'<ul class="xp-facts">{facts_html}</ul>'
        f'<div class="xp-actions"><a class="xp-open" href="/experience/{x["slug"]}/"><span>Open the full role<span class="sr-only">: {e(job["title"])}, {e(short)}</span></span><i aria-hidden="true">{NEXT}</i></a></div></div>'
        f'<div class="xp-graphic" aria-hidden="true"{morph}>{render(x,job)}</div></div></div><span class="xp-veil" aria-hidden="true"></span></article>'
        f'<div class="xp-hold" aria-hidden="true"></div>')
 rail=''.join(f'<a href="#xp-{x["slug"]}"><span>{e(x.get("short",x["company"]))}</span></a>' for x,_ in jobs)
 fonts='&amp;family='.join(x['font']['query'] for x,_ in jobs)
 section=(f'<section class="xp-chapters" id="experience" aria-labelledby="xp-chapters-heading"><h2 class="sr-only" id="xp-chapters-heading">Experience, role by role</h2>'
          f'<nav class="xp-rail" aria-label="Jump to a role" hidden>{rail}</nav>{out}</section>')
 return section,fonts


def experience_jobs():
 earlier=earlier_roles();jobs=[]
 for x in EXPERIENCE:
  if x['source']=='resume':job=next(j for j in RESUME['experience'] if j['company']==x['company'])
  else:job=dict(earlier[x['company']])
  if x['slug']=='wsg-community-outreach':
   h=COPY['health_outreach'];job['bullets']=[h['summary'],h['connection']];job['location']='Bydgoszcz, Poland'
  jobs.append((x,job))
 return jobs


def experience():
 from experience_graphics import render
 jobs=experience_jobs()
 for i,(x,job) in enumerate(jobs):
  nx,njob=jobs[(i+1)%len(jobs)]
  s=parse('contact.html');s.main.clear()
  style=xp_style(x)
  present='Present' in job['dates']
  short=x.get('short',x['company'])
  meta=[('Organisation',x['company']),('Period',job['dates']),('Location',job['location'] or '—'),('Status','Current role' if present else 'Completed')]
  meta_html=''.join(f'<div><dt>{k}</dt><dd>{e(v)}</dd></div>' for k,v in meta if v and v!='—')
  note=f'<p class="xp-graphic-note">{e(x["graphic_note"])}</p>' if x['graphic_note'] else ''
  morph='' if x['layout']=='overlay' else f' style="view-transition-name:xp-g-{x["slug"]}"'
  hero=(f'<section class="xp-hero xp-layout-{x["layout"]}"><div class="shell xp-hero-grid">'
        f'<div class="xp-hero-copy"><a class="xp-back" href="/about/#experience">Experience /</a>'
        f'<h1 class="xp-title">{e(job["title"])}</h1><p class="xp-org">{e(short)} · {e(job["dates"])}</p>'
        f'<dl class="xp-meta">{meta_html}</dl></div>'
        f'<div class="xp-graphic" aria-hidden="true"{morph}>{render(x,job)}</div>{note}</div></section>')
  did=''.join('<p>'+e(b)+'</p>' for b in job['bullets'])
  body=(f'<section class="xp-section"><div class="shell xp-split reveal"><p class="xp-label">{e(x["labels"][0])}</p>'
        f'<div class="xp-copy">{did}</div></div></section>')
  if x['photos']:
   photos=''.join(f'<figure><img src="{e(ph["src"])}" alt="{e(ph["alt"])}" loading="lazy" decoding="async"></figure>' for ph in x['photos'])
   body+=f'<section class="xp-section xp-photos-section" aria-label="Photos"><div class="shell"><div class="xp-photos reveal">{photos}</div></div></section>'
  cards=''
  for ev in x['evidence']:
   ext=ev['url'].startswith('https://')
   media=''
   if ev.get('image'):media=f'<img src="/assets/images/projects/{ev["image"]}.webp" alt="{e(ev["alt"])}" loading="lazy" decoding="async">'
   elif ev.get('photo'):media=f'<img src="{e(ev["photo"])}" alt="{e(ev["alt"])}" loading="lazy" decoding="async">'
   elif ev.get('board'):media=results_board(ev['board'])
   icon=ARROW if ext else NEXT
   cards+=f'<a class="xp-evidence{" has-media" if media else ""}" href="{e(ev["url"])}"{" rel=noopener" if ext else ""}>{("<span class=xp-evidence-media>"+media+"</span>") if media else ""}<span class="xp-evidence-text"><strong>{e(ev["label"])}</strong>{icon}</span></a>'
  body+=(f'<section class="xp-section xp-section-alt"><div class="shell xp-split reveal"><p class="xp-label">{e(x["labels"][1])}</p>'
         f'<div class="xp-evidence-grid">{cards}</div></div></section>')
  nt=nx['theme']
  body+=(f'<a class="xp-next" href="/experience/{nx["slug"]}/" style="--n-bg:{nt["bg"]};--n-ink:{nt["ink"]};--n-accent:{nt["accent"]};--n-display:{nx["font"]["display"]}">'
         f'<span class="shell"><small>{e(x["labels"][2])}</small><strong>{e(njob["title"])}</strong><span class="xp-next-org">{e(nx.get("short",nx["company"]))}</span>{NEXT}</span></a>')
  s.main.append(frag(f'<article class="xp xp-{x["slug"]} xp-tier-{x["tier"]}" style="{style}">{hero}{body}</article>'))
  s.body['class']=s.body.get('class',[])+['xp-page']
  theme_page(s,x,'.xp-hero')
  finalize(s,f'experience/{x["slug"]}/index.html',f'{job["title"]}, {short}',f'{job["title"]} at {x["company"]} ({job["dates"]}): {job["bullets"][0]}','/about/')


def main():
 home();work();about();contact();notes();cv();experience()
 for i,p in enumerate(PROJECTS):case(p,i)
 from build_product_exercise import build
 build(ROOT)
 s=parse('contact.html');s.main.clear();s.main.append(frag('<section class="page-hero"><div class="shell page-hero-grid"><p class="kicker">404</p><h1>Page not found.</h1><div class="inline-actions"><a class="button button-dark" href="/">Home</a><a class="text-link" href="/work/">Browse projects</a></div></div></section>'));finalize(s,'404.html','Page Not Found','Return to Dawit Feleke’s homepage or projects.')
 paths=['','work/','about/','cv/','contact/','notes/','work/stress-support-discovery/']+['work/'+p['slug']+'/' for p in PROJECTS+ARCHIVE]+['experience/'+x['slug']+'/' for x in EXPERIENCE]
 (ROOT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>https://dawitfeleke.com/'+p+'</loc></url>' for p in paths)+'</urlset>')
 (ROOT/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: https://dawitfeleke.com/sitemap.xml\n')
 write_sw()
 print(f'Built {len(paths)+1} HTML pages including 404, plus indexing files and sw.js')

SW_TEMPLATE = """// Caching for a static site on a host with short cache headers (generated by scripts/build_site.py).
// Pages: the network when it answers promptly, otherwise the last copy. Assets: versioned files never
// change, so they come straight from the cache; the rest refresh in the background.
const CACHE = "dawit-%(stamp)s";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
const put = async (request, response) => {
  if (response.ok && response.type === "basic") (await caches.open(CACHE)).put(request, response.clone());
  return response;
};
self.addEventListener("fetch", (event) => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || request.headers.has("range") || url.pathname.endsWith(".pdf") || url.pathname === "/sw.js") return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      const network = fetch(request).then((response) => put(request, response));
      network.catch(() => {});
      try { return await Promise.race([network, timeout(cached ? 3500 : 30000)]); }
      catch (error) { return cached || network; }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) {
      if (!url.search.includes("v=")) event.waitUntil(fetch(request).then((response) => put(request, response)).catch(() => {}));
      return cached;
    }
    return put(request, await fetch(request));
  })());
});
"""


def write_sw():
    from datetime import datetime
    (ROOT/'sw.js').write_text(SW_TEMPLATE % {'stamp': f"{VERSION}-{datetime.now().strftime('%Y%m%d%H%M')}"})


if __name__=='__main__':main()
