from bs4 import BeautifulSoup
from pathlib import Path
import html
SECTIONS = [('The decision to investigate', 'How can a new user complete a useful first check-in and choose to return, while understanding what the product does with sensitive information? This is an independent proposed discovery exercise, not commissioned work or a completed study.'), ('Start with people', 'Recruit a small, varied pilot group through the team’s approved enterprise partners. Invite frequent users, people who stopped, and people who have not activated. Separate employee feedback from sponsor expectations and make participation voluntary.'), ('Observe before suggesting', 'Ask participants to try a first check-in while describing what they expect. Ask: What brought you here today? What do you think happens next? Was any prompt hard to answer? What would make you hesitate to return? Record observations separately from interpretations.'), ('Turn evidence into a decision', 'Keep a simple evidence log: observation, journey step, participant context, candidate explanation, and next action. Prioritize repeated barriers that prevent the core task, then discuss the smallest feasible change with design and engineering. A hypothesis is not a finding.'), ('Proposed measures', 'Activation: first check-in completed divided by eligible new users, with the denominator fixed before analysis. Completion: completed check-ins divided by started check-ins. Return: activated users returning on day 7, with a defined observation window. Time: median and upper-percentile completion time. Pair these with optional usefulness feedback and interviews. No baseline, target lift, or result is claimed.'), ('One testable hypothesis', 'If new users do not understand why a question is asked, a short explanation may improve first-session completion. First establish that the confusion occurs; then compare the revised flow with the baseline. For a small pilot, report counts and qualitative evidence and avoid unsupported causal conclusions.'), ('Trust and team handoff', 'Before recording sessions, agree consent and handling with the team. Avoid copying sensitive narratives into routine analytics. Review what employers can see, and involve the appropriate clinical or safety lead in therapeutic wording and support boundaries. A daily handoff should name the observed issue, supporting evidence, proposed change, owner, and follow-up measure.'), ('The first month', 'Week 1: understand the MVP, partner expectations, current data, and participant recruitment. Week 2: observe first-use journeys and speak with returning and inactive users. Week 3: prioritize one evidenced barrier and ship a small change with the team. Week 4: review what changed, what remains uncertain, and the next decision. This is a proposed sequence, not a promise of measured improvement.')]
def build(root):
    p=root/'work/stress-support-discovery/index.html'
    p.parent.mkdir(parents=True,exist_ok=True)
    s=BeautifulSoup((root/'work/future-quest/index.html').read_text(),'html.parser')
    # The Future Quest page is only borrowed as a shell: drop its role theme so this page keeps the site's own look.
    s.body['class']=[c for c in s.body.get('class',[]) if c!='xp-themed'];s.body.attrs.pop('style',None)
    for tag in s.select('link[data-theme-font], link[href*="experience.css"], link[href*="themed.css"]'):tag.decompose()
    s.title.string='Stress Support Discovery Exercise | Dawit A. Feleke'
    s.select_one('link[rel=canonical]')['href']='https://dawitfeleke.com/work/stress-support-discovery/'
    for tag in s.select('meta[property="og:title"], meta[name="twitter:title"]'):tag['content']=s.title.string
    for tag in s.select('meta[property="og:url"]'):tag['content']='https://dawitfeleke.com/work/stress-support-discovery/'
    for tag in s.select('meta[name=description],meta[property="og:description"],meta[name="twitter:description"]'):tag['content']='Independent proposed discovery approach for a workplace stress-support MVP. No user research or outcomes are claimed.'
    s.select_one('meta[property="og:image"]')['content']='https://dawitfeleke.com/assets/images/dawit-portrait-960.jpg'
    s.select_one('meta[name="twitter:image"]')['content']='https://dawitfeleke.com/assets/images/dawit-portrait-960.jpg'
    main=s.main
    main.clear()
    lead='<section class="page-hero"><div class="shell page-hero-grid"><h1>Learning from<br>the first check-in.</h1><p>A proposed approach to discovery for a workplace stress-support MVP. Prepared by Dawit A. Feleke. No affiliation, completed research, or clinical outcome is claimed.</p><a class="text-link" href="../../">Browse product experience</a></div></section>'
    main.append(BeautifulSoup(lead,'html.parser'))
    for title,text in SECTIONS:
        main.append(BeautifulSoup('<section class="case-section"><div class="shell case-copy-grid"><h2>'+html.escape(title)+'</h2><div class="long-copy"><p>'+html.escape(text)+'</p></div></div></section>','html.parser'))
    p.write_text(str(s))
    home=root/'index.html'
    h=BeautifulSoup(home.read_text(),'html.parser')
    arrow='<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h11M11 5l5 5-5 5"/></svg>'
    section=BeautifulSoup('<section class="section exercise-section"><div class="shell"><div class="exercise-panel reveal"><div><p class="exercise-tag">Proposed approach · not delivered work</p><h2>How I would <em>learn from users.</em></h2></div><div><a class="text-link" href="work/stress-support-discovery/">Read the discovery approach '+arrow+'</a></div></div></div></section>','html.parser')
    h.select_one('.xp-chapters').insert_after(section)
    def size(name):
        kb=(root/'assets'/name).stat().st_size/1024
        return f'{kb/1024:.1f} MB' if kb>1024 else f'{max(1,round(kb))} KB'
    down='<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 3v11M5 9l5 5 5-5M4 17h12"/></svg>'
    downloads=('<div class="download-row reveal" aria-label="Downloads">'
      f'<a class="download-card" href="assets/Dawit_Feleke_CV.pdf" download="Dawit_Feleke_CV.pdf"><span class="download-icon">{down}</span><span><strong>Product Manager CV</strong><small>PDF · 2 pages · {size("Dawit_Feleke_CV.pdf")}</small></span></a>'
      f'<a class="download-card" href="assets/Dawit_Feleke_Product_Portfolio.pdf"><span class="download-icon">{down}</span><span><strong>Product portfolio</strong><small>PDF · case studies · {size("Dawit_Feleke_Product_Portfolio.pdf")}</small></span></a>'
      '</div>')
    h.select_one('.contact-cta .shell').append(BeautifulSoup(downloads,'html.parser'))
    home.write_text(str(h))
