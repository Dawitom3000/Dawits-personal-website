#!/usr/bin/env python3
"""Build one ATS-friendly PDF and render its exact pages for the website preview."""
import html
import json
import shutil
from pathlib import Path
import fitz
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, KeepTogether

ROOT = Path(__file__).resolve().parents[1]
r = json.loads((ROOT/'content/resume.json').read_text())
OUT = ROOT/'output/pdf/Dawit_Feleke_CV.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
GREEN = colors.HexColor('#173f35')
INK = colors.HexColor('#202822')
MUTED = colors.HexColor('#59645d')
styles = {
    'name': ParagraphStyle('name', fontName='Helvetica-Bold', fontSize=24, leading=27, textColor=GREEN, spaceAfter=6),
    'headline': ParagraphStyle('headline', fontName='Helvetica', fontSize=11, leading=15, textColor=INK, spaceAfter=8),
    'contact': ParagraphStyle('contact', fontName='Helvetica', fontSize=8.9, leading=12, textColor=MUTED, spaceAfter=4),
    'section': ParagraphStyle('section', fontName='Helvetica-Bold', fontSize=10, leading=14, textColor=GREEN, spaceBefore=11, spaceAfter=7, keepWithNext=True),
    'body': ParagraphStyle('body', fontName='Helvetica', fontSize=9.7, leading=12.5, textColor=INK, spaceAfter=5),
    'skill': ParagraphStyle('skill', fontName='Helvetica', fontSize=9.3, leading=12, textColor=INK, spaceAfter=4),
    'job': ParagraphStyle('job', fontName='Helvetica-Bold', fontSize=10.2, leading=13.3, textColor=INK, spaceAfter=3, keepWithNext=True),
    'meta': ParagraphStyle('meta', fontName='Helvetica', fontSize=9, leading=12, textColor=MUTED, spaceAfter=4, keepWithNext=True),
    'bullet': ParagraphStyle('bullet', fontName='Helvetica', fontSize=9.4, leading=12.2, textColor=INK, leftIndent=10, firstLineIndent=-10, spaceAfter=4),
    'url': ParagraphStyle('url', fontName='Helvetica', fontSize=8.3, leading=11, textColor=GREEN, spaceAfter=5),
}
esc=html.escape
def p(value, style='body'): return Paragraph(esc(value), styles[style])
def heading(value): return p(value.upper(),'section')
def job(j):
    meta=j['company']+' | '+j['dates'] + (' | '+j['location'] if j['location'] else '')
    return [p(j['title'],'job'),p(meta,'meta')] + [p('- '+b,'bullet') for b in j['bullets']] + [Spacer(1,6)]

story=[p(r['name'].upper(),'name'),p(r['headline'],'headline'),p(r['email']+' | '+r['phone']+' | '+r['location'],'contact')]
links=f'<link href="{r["website"]}">dawitfeleke.com</link> | <link href="{r["github"]}">github.com/Dawitom3000</link> | <link href="{r["linkedin"]}">LinkedIn: dawit-feleke-991b0a288</link>'
story.append(Paragraph(links,styles['contact']))
story.extend([heading('Summary'),p(r['summary']),heading('Product and technical skills')])
for s in r['skills']:
    story.append(Paragraph('<b>'+esc(s['category'])+':</b> '+esc(s['items']),styles['skill']))
story.append(heading('Relevant experience'))
for j in r['experience'][:2]:story.append(KeepTogether(job(j)))
story.append(PageBreak())
story.append(heading('Relevant experience - continued'))
for j in r['experience'][2:]:story.append(KeepTogether(job(j)))
story.append(heading('Selected work'))
for pr in r['projects']:
    block=[p(pr['name'],'job'),p(pr['role'],'meta'),p(pr['text'],'body')]
    label=pr['url'].removeprefix('https://')
    block.append(Paragraph('<link href="'+esc(pr['url'])+'">'+esc(label)+'</link>',styles['url']))
    story.append(KeepTogether(block))
ed=r['education']
story += [heading('Education'),p(ed['institution']+' | '+ed['dates'],'job'),p(ed['studies']),heading('Languages & additional experience'),p(r['languages'],'skill'),p(r['additional'],'skill')]

def footer(canvas,doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor('#d9ddd3'))
    canvas.setLineWidth(.5)
    canvas.line(42,35,A4[0]-42,35)
    canvas.setFont('Helvetica',8)
    canvas.setFillColor(MUTED)
    canvas.drawString(42,23,r['name'].upper()+' | PRODUCT MANAGEMENT & DELIVERY')
    canvas.drawRightString(A4[0]-42,23,str(doc.page))
    canvas.restoreState()

doc=SimpleDocTemplate(str(OUT),pagesize=A4,leftMargin=42,rightMargin=42,topMargin=36,bottomMargin=46,title=r['name']+' - Product Management CV',author=r['full_name'],subject='Product planning, user workflows, and cross-functional delivery')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
pdf=fitz.open(OUT)
if len(pdf)!=2:raise RuntimeError(f'Expected a two-page CV, got {len(pdf)}. Adjust layout before publishing.')
preview=ROOT/'assets/cv';preview.mkdir(parents=True,exist_ok=True)
for i,page in enumerate(pdf):
    page.get_pixmap(matrix=fitz.Matrix(2,2),alpha=False).save(str(preview/f'page-{i+1}.png'))
    for block in page.get_text('blocks'):
        if block[1]<0 or block[3]>A4[1]:raise RuntimeError('Text extends outside PDF page')
text='\n'.join(page.get_text() for page in pdf)
assert 'Software Engineering' in text and '2018 - 2021' in text
assert 'Bachelor' not in text
(ROOT/'output/pdf/Dawit_Feleke_CV.txt').write_text(text)
shutil.copyfile(OUT,ROOT/'assets/Dawit_Feleke_CV.pdf')
print(f'Created two-page PDF ({OUT.stat().st_size:,} bytes) and matching rendered previews')
