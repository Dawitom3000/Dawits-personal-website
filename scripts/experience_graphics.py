"""Signature graphics for the experience pages.

Every graphic is decorative (aria-hidden) and complete at rest. Motion is added only
under html.motion: entrances in assets/css/experience.css, story beats in
assets/js/graphics.js. Text comes from the CV and case studies; nothing is invented.
"""
import html
import json

e = html.escape


# Aquila board content: stage names, the chip a card shows there, and the step line.
# Step lines use Aquila's own modules (Mindflow Tasks, Review Queue, Team Stats) and the
# CV's wording. Projects are numbered placeholders: no client names or metrics invented.
AQUILA_STAGES = [
    {'name': 'Intake', 'hint': 'Client project analysed', 'chip': 'Scoping',
     'steps': ['Client requirements analysed', 'Scope and delivery agreed'],
     'message': 'received from client'},
    {'name': 'Collection', 'hint': 'Dataset operations', 'chip': 'Collecting',
     'steps': ['Assigned in Mindflow Tasks', 'Dataset collection underway'],
     'message': 'assigned in Mindflow Tasks'},
    {'name': 'Review', 'hint': 'Quality checks', 'chip': 'In review',
     'steps': ['Quality check in Review Queue', 'Reviewer feedback returned'],
     'message': 'entered the Review Queue'},
    {'name': 'Delivery', 'hint': 'Handed to client', 'chip': 'Delivered',
     'steps': ['Handed to client', 'Logged in Team Stats'],
     'message': 'handed to client'},
]


# GitHub Octicons (MIT): an open issue, a completed issue, and the project board icon.
OCT_OPEN = '<svg class="g-oct g-oct-open" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/><path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z"/></svg>'
OCT_DONE = '<svg class="g-oct g-oct-done" viewBox="0 0 16 16" aria-hidden="true"><path d="M11.28 6.78a.75.75 0 0 0-1.06-1.06L7.25 8.69 5.78 7.22a.75.75 0 0 0-1.06 1.06l2 2a.75.75 0 0 0 1.06 0l3.5-3.5Z"/><path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0Zm-1.5 0a6.5 6.5 0 1 0-13 0 6.5 6.5 0 0 0 13 0Z"/></svg>'
OCT_PROJECT = '<svg class="g-oct" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.75 0h12.5C15.216 0 16 .784 16 1.75v12.5A1.75 1.75 0 0 1 14.25 16H1.75A1.75 1.75 0 0 1 0 14.25V1.75C0 .784.784 0 1.75 0ZM1.5 1.75v12.5c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V1.75a.25.25 0 0 0-.25-.25H1.75a.25.25 0 0 0-.25.25ZM11.75 3a.75.75 0 0 1 .75.75v7.5a.75.75 0 0 1-1.5 0v-7.5a.75.75 0 0 1 .75-.75Zm-8.25.75a.75.75 0 0 1 1.5 0v5.5a.75.75 0 0 1-1.5 0ZM8 3a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 3Z"/></svg>'


def aquila_card(n, stage, i=0, pos=0):
    st = AQUILA_STAGES[stage]
    return (f'<div class="g-card" data-n="{n}" style="--i:{i}"><span class="g-card-lift"></span><div class="g-card-in">'
            f'<div class="g-card-top"><span class="g-card-ref">{OCT_OPEN}{OCT_DONE}<span class="g-card-id">aquila #{n}</span></span>'
            f'<span class="g-chip"><span class="g-chip-text">{e(st["chip"])}</span></span></div>'
            f'<p class="g-card-step">{e(st["steps"][pos])}</p>'
            f'<span class="g-card-bar"><b style="--p:{(stage * 2 + pos + 1) / 8:g}"></b></span></div></div>')


def pipeline(x, job):
    # At rest: two projects per lane, newest on top; #8 is the latest intake.
    # Within a lane the newer project shows the stage's first step, the older one its second.
    cols = ''
    for i, st in enumerate(AQUILA_STAGES):
        newest = 8 - i * 2
        cards = aquila_card(newest, i, i * 2, 0) + aquila_card(newest - 1, i, i * 2 + 1, 1)
        cols += (f'<div class="g-lane" data-stage="{i}"><div class="g-lane-head"><span class="g-lane-name"><i class="g-lane-status"></i>{e(st["name"])}<span class="g-lane-count">2</span></span>'
                 f'<span class="g-lane-hint">{e(st["hint"])}</span></div><div class="g-lane-body">{cards}</div></div>')
    data = e(json.dumps([{k: st[k] for k in ('chip', 'steps', 'message')} for st in AQUILA_STAGES]))
    return (f'<div class="g g-pipeline" data-aquila="{data}"><div class="g-console-bar"><span class="g-gh-title">{OCT_PROJECT}<b>Aquila</b><span>/ internal workflow</span></span>'
            '<span class="g-gh-deploy"><i></i>Deployed internally</span></div>'
            f'<div class="g-lanes">{cols}</div>'
            '<p class="g-ticker"><span class="g-ticker-label">System messages</span><span class="g-ticker-text">aquila #1 handed to client</span></p></div>')


# Future Quest: the student journey moved online (CV wording). A student dot travels
# stop to stop; the app card above shows the step.
JOURNEY_STEPS = [
    {'stop': ('Discover', 'opportunities'), 'title': 'Discover opportunities', 'text': 'Opportunity discovery, online'},
    {'stop': ('Study', 'resources'), 'title': 'Study resources', 'text': 'Resources in one place'},
    {'stop': ('Consult', 'with advisers'), 'title': 'Consult with advisers', 'text': 'Consultations without an office visit'},
    {'stop': ('Apply', 'with support'), 'title': 'Apply with support', 'text': 'Application support to the finish'},
]


def journey(x, job):
    # Stops on a 730 x 270 map. Labels are HTML chips placed over the map, so they keep a
    # readable size at every width; `side` puts a chip above or below its stop.
    pts = [(50, 195), (255, 105), (475, 180), (680, 100)]
    sides = ['below', 'above', 'below', 'above']
    d = 'M 50 195 C 140 195, 165 105, 255 105 S 395 190, 475 180 S 600 100, 680 100'
    last = len(JOURNEY_STEPS) - 1
    state = lambda i: 'is-now' if i == last else 'is-done'  # complete at rest
    stops = ''.join(f'<g transform="translate({cx} {cy})"><g class="g-stop {state(i)}" style="--i:{i}"><circle r="11"/><path d="M -4.5 0.5 L -1.2 3.8 L 4.8 -3.2"/></g></g>'
                    for i, (cx, cy) in enumerate(pts))
    sparks = ''.join(f'<circle r="3" style="--a:{a}deg"/>' for a in range(0, 360, 45))
    chips = ''.join(f'<li class="g-stopchip is-{side} {state(i)}" style="--x:{cx / 730 * 100:.2f}%;--y:{cy / 270 * 100:.2f}%;--i:{i}">'
                    f'<span class="g-stopchip-n">{i + 1:02d}</span><b>{e(s["stop"][0])}</b><small>{e(s["stop"][1])}</small></li>'
                    for i, ((cx, cy), side, s) in enumerate(zip(pts, sides, JOURNEY_STEPS)))
    bar = '<i class="is-on"><b></b></i>' * len(JOURNEY_STEPS)
    data = e(json.dumps([{'title': s['title'], 'text': s['text']} for s in JOURNEY_STEPS]))
    end_step = JOURNEY_STEPS[last]
    ax, ay = pts[last]
    return (f'<div class="g g-journey" data-journey="{data}">'
            f'<div class="g-screen"><small><span class="g-screen-step">Step {last + 1} of {last + 1}</span> · Future Quest</small>'
            f'<b class="g-screen-title">{e(end_step["title"])}</b><span class="g-screen-text">{e(end_step["text"])}</span><span class="g-screen-bar">{bar}</span></div>'
            f'<div class="g-map"><svg viewBox="0 0 730 270" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'
            f'<path class="g-route-ghost" d="{d}"/><path class="g-route-glow" d="{d}" pathLength="1"/><path class="g-route" d="{d}" pathLength="1"/>{stops}'
            f'<circle class="g-ripple" r="11" cx="{ax}" cy="{ay}"/><g class="g-sparks" transform="translate({ax} {ay})">{sparks}</g>'
            f'<g class="g-student" style="transform:translate({ax}px,{ay}px)"><g class="g-student-body"><circle class="g-student-halo" r="20"/><circle class="g-student-dot" r="9"/></g></g></svg>'
            f'<ol class="g-stopchips">{chips}</ol></div>'
            '<p class="g-office">From one office in Addis Ababa → <b>a journey anyone can start online</b> · launched 2024</p></div>')


# Pinnacle AI: the multi-branch CRM's real modules (CV). Movements are illustrative.
LEDGER_MODULES = ['Purchasing', 'Warehouse stock', 'Shop sales', 'Transfers', 'Customers']
LEDGER_LOCATIONS = [('W', 'Warehouse', 120), ('A', 'Branch A', 60), ('B', 'Branch B', 70)]
LEDGER_BEATS = [
    {'module': 'Warehouse stock', 'text': 'Stock levels reviewed · all locations', 'change': {}},
    {'module': 'Purchasing', 'text': 'Purchase received · Warehouse', 'change': {'W': 60}},
    {'module': 'Transfers', 'text': 'Transfer · Warehouse → Branch A', 'change': {'W': -30, 'A': 30}, 'from': 'W', 'to': 'A'},
    {'module': 'Shop sales', 'text': 'Sale recorded · Branch A', 'change': {'A': -30}},
    {'module': 'Transfers', 'text': 'Transfer · Warehouse → Branch B', 'change': {'W': -30, 'B': 30}, 'from': 'W', 'to': 'B'},
    {'module': 'Shop sales', 'text': 'Sale recorded · Branch B', 'change': {'B': -30}},
    {'module': 'Customers', 'text': 'Customer record updated · Branch B', 'change': {}},
]
LEDGER_MAX = 200


def ledger(x, job):
    side = ''.join(f'<span class="g-mod{" is-on" if m == "Customers" else ""}">{e(m)}</span>' for m in LEDGER_MODULES)
    rows = ''.join(f'<div class="g-branch" data-loc="{k}"><small>{e(name)}</small><span class="g-level"><b style="--w:{v / LEDGER_MAX:g}"></b></span><output>{v}</output></div>'
                   for k, name, v in LEDGER_LOCATIONS)
    log = ''.join(f'<li><i></i><span>{e(b["text"])}</span><small>{e(b["module"])}</small></li>' for b in (LEDGER_BEATS[6], LEDGER_BEATS[5], LEDGER_BEATS[4]))
    data = e(json.dumps({'beats': LEDGER_BEATS, 'max': LEDGER_MAX}))
    return (f'<div class="g g-ledger" data-ledger="{data}"><div class="g-side"><span class="g-side-pill"></span>{side}</div><div class="g-main">'
            '<p class="g-main-head"><span>Stock by location</span><span>Units</span></p>'
            f'<div class="g-branches">{rows}</div><span class="g-transfer"></span>'
            f'<ol class="g-log">{log}</ol><p class="g-axis"><span>Multi-branch CRM</span><span>Illustrative</span></p></div></div>')


# Headway: a client's education and visa journey (archive case study).
HEADWAY_STAGES = ['Consultation', 'Admission', 'Visa', 'Departure']


# Plane icon (Material Icons "flight", Apache 2.0), turned to point right.
PLANE = '<svg class="g-plane-icon" viewBox="0 0 24 24" aria-hidden="true"><path transform="rotate(90 12 12)" d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>'


# Split-flap board codes for the four stages (illustrative, like a departures board).
HEADWAY_STATUS = ['CONSULT', 'ADMITTED', 'VISA OK', 'DEPARTED']
FLAP_CELLS = 8


def flaps(text, n):
    cells = ''
    for c in text.upper().ljust(n):
        c = e(c)
        cells += (f'<span class="g-flap"><b class="g-flap-t">{c}</b><b class="g-flap-b">{c}</b>'
                  '<i class="g-flap-ft"></i><i class="g-flap-fb"></i></span>')
    return cells


def boarding(x, job):
    last = len(HEADWAY_STAGES) - 1
    stages = ''.join(f'<li class="is-on{" is-now" if i == last else ""}"><i></i><span>{e(s)}</span></li>' for i, s in enumerate(HEADWAY_STAGES))
    return ('<div class="g g-boarding" data-boarding data-status="' + e(json.dumps(HEADWAY_STATUS)) + '"><div class="g-tilt"><div class="g-pass"><div class="g-pass-main">'
            '<p class="g-pass-head"><span>Boarding pass</span><span>Headway Travel Firm</span></p>'
            f'<div class="g-route-row"><span>ADD<small>Addis Ababa</small></span><span class="g-plane"><b class="g-route-fill"></b>{PLANE}</span><span>ABROAD<small>Study &amp; work</small></span></div>'
            f'<div class="g-trip"><i class="g-glide" aria-hidden="true"></i><span class="g-trip-line"><b class="g-plane-fill"></b>'
            f'<svg class="g-arcs" aria-hidden="true"></svg><i class="g-trip-ghost" aria-hidden="true">{PLANE}</i><i class="g-trip-plane">{PLANE}</i></span><ol class="g-stages">{stages}</ol></div>'
            '<dl><div><dt>Service</dt><dd>Education consultancy</dd></div><div><dt>Team</dt><dd>Seven people</dd></div><div><dt>Founded</dt><dd>July 2021</dd></div><div><dt>Role</dt><dd>Founder &amp; MD</dd></div></dl>'
            '<i class="g-glare" aria-hidden="true"></i></div>'
            '<div class="g-stub"><i class="g-foil" aria-hidden="true"></i><div><small>Passenger</small><b class="g-passenger">Student</b></div>'
            f'<div class="g-status"><small>Stage <span class="g-board g-board-n" aria-hidden="true">{flaps(str(last + 1), 1)}</span> of {last + 1}</small>'
            f'<span class="sr-only g-status-sr">Stage {last + 1} of {last + 1}: {e(HEADWAY_STAGES[-1])}</span>'
            f'<span class="g-board g-board-word" aria-hidden="true">{flaps(HEADWAY_STATUS[-1], FLAP_CELLS)}</span></div>'
            '<div class="g-stamp-zone"><span class="g-barcode"><i class="g-scan"></i></span>'
            '<span class="g-stamp"><span>Headway<br>Est. 2021<br>Addis Ababa</span></span></div><small>Gate · Future Quest</small>'
            '<i class="g-glare" aria-hidden="true"></i></div></div></div></div>')


# Next Level: the work itself (CV), in kinetic bands that respond to scrolling.
def marquee(x, job):
    rows = [('Company website launched', 'r1'), ('Content · Information structure · Delivery', 'r2'), ('Marketing managers · Stakeholders', 'r3')]
    out = ''
    for text, cls in rows:
        chunk = f'<span>{e(text)} · </span>' * 3
        out += f'<div class="g-band {cls}"><div class="g-band-track">{chunk}{chunk}</div></div>'
    return f'<div class="g g-marquee" data-marquee>{out}</div>'


# EthioBallers: "the playbook". The account's four real content themes (archive) are the four
# players in a half-court play; the ball runs the play and scores, and the followers climb from
# 20+ to 6,000+. Only figures from the case study are shown (followers, likes, team of three).
PLAY_VIEW = (500, 330)
PLAY_HOOP = (250, 54)
# (theme, x, y, label side), in the order the ball passes.
PLAY_NODES = [('Coaches', 250, 292, 'r'), ('Training', 100, 228, 'a'), ('Athletes', 404, 228, 'a'), ('Youth development', 452, 104, 'l')]


def play_legs():
    """Quadratic passes between the nodes (bowing upward), then a lofted shot to the rim."""
    pts = [(x, y) for _, x, y, _ in PLAY_NODES] + [PLAY_HOOP]
    legs = []
    for i in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        if i == len(pts) - 2:
            cx, cy = (x0 + x1) / 2 + 60, -6          # the shot: a high arc
        else:
            mx, my = (x0 + x1) / 2, (y0 + y1) / 2
            dx, dy = x1 - x0, y1 - y0
            length = (dx * dx + dy * dy) ** .5
            nx, ny = dy / length, -dx / length         # a normal to the pass
            if ny > 0:
                nx, ny = -nx, -ny                      # bow toward the top of the court
            cx, cy = mx + nx * length * .2, my + ny * length * .2
        legs.append(f'M{x0} {y0}Q{cx:.0f} {cy:.0f} {x1} {y1}')
    return legs


def feed(x, job):
    w, h = PLAY_VIEW
    legs = play_legs()
    court = ('<path pathLength="1" d="M1 329V10H499V329"/><rect pathLength="1" x="170" y="10" width="160" height="190" class="g-paint"/>'
             '<path pathLength="1" d="M190 200A60 60 0 0 1 310 200"/><path d="M190 200A60 60 0 0 0 310 200" class="g-dash"/>'
             '<path pathLength="1" d="M210 54A40 40 0 0 0 290 54"/><path pathLength="1" d="M30 10V143.5A237.5 237.5 0 0 0 470 143.5V10"/><path pathLength="1" d="M220 40H280" class="g-board"/>')
    routes = ''.join(f'<path d="{d}" pathLength="1"/>' for d in legs)
    trails = ''.join(f'<path d="{d}" pathLength="1" class="g-trail"/>' for d in legs)
    nodes = ''.join(
        f'<span class="g-node" data-side="{side}" style="left:{x / w * 100:.2f}%;top:{y / h * 100:.2f}%"><i class="g-node-ring"></i><b>{k + 1}</b><em>{e(name)}</em></span>'
        for k, (name, x, y, side) in enumerate(PLAY_NODES))
    hx, hy = PLAY_HOOP
    return ('<div class="g g-play" data-play>'
            '<div class="g-play-bar"><span>Playbook · TikTok content</span><span>4 content themes</span></div>'
            f'<div class="g-play-court"><svg viewBox="0 0 {w} {h}" aria-hidden="true"><g class="g-lines">{court}</g>'
            f'<g class="g-route">{routes}</g><g class="g-trails">{trails}</g>'
            f'<circle class="g-rim" cx="{hx}" cy="{hy}" r="9"/>'
            f'<g class="g-ball" style="transform:translate({hx}px,{hy}px)"><circle r="7.5"/><path d="M-7.5 0H7.5M0-7.5V7.5M-5.3-5.3Q0 0-5.3 5.3M5.3-5.3Q0 0 5.3 5.3"/></g></svg>'
            f'{nodes}</div>'
            '<div class="g-score">'
            '<div class="g-tile g-tile-main"><small>TikTok followers</small><b data-count="6000">6,000+</b><span>from 20+ · 2025 – early 2026</span></div>'
            '<div class="g-tile"><small>Likes</small><b>50K+</b><span>TikTok</span></div>'
            '<div class="g-tile"><small>Creative team</small><b>3</b><span>editing · creative direction · digital marketing</span></div>'
            '</div></div>')


# Bana Records: the repeatable release system Dawit built (archive), shown as a
# now-playing player. The four "tracks" are the release stages; the covers are real
# Bana photos and the label mark. Track lengths are illustrative.
RELEASE_TRACKS = [
    ('Plan', 'Release schedule', '/assets/images/bana/bana-cover-label.jpg', '#d7263d', 15),
    ('Production', 'Filming and editing', '/assets/images/bana/bana-cover-studio.jpg', '#3d5a96', 13),
    ('Quality gate', 'Checked before release', '/assets/images/bana/bana-cover-tea.jpg', '#b0703a', 16),
    ('Release', 'Out to the audience', '/assets/images/bana/bana-cover-wide.jpg', '#2f7d5a', 14),
]
WAVE_BARS = 44
ICON = {
    'shuffle': 'M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
    'prev': 'M6 6h2v12H6zm3.5 6 8.5 6V6z',
    'next': 'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z',
    'play': 'M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z',
    'pause': 'M7 5h3.2v14H7zm6.8 0H17v14h-3.2z',
    'repeat': 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
}


def icon(name, cls=''):
    return f'<svg class="g-ic {cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="{ICON[name]}"/></svg>'


def track_wave(k):
    """A song-like loudness shape: quiet intro, verse, louder chorus, short outro."""
    out = []
    for i in range(WAVE_BARS):
        x = i / (WAVE_BARS - 1)
        env = 0.32 + 0.5 * min(1, x / 0.18) * (1 - max(0, (x - 0.88) / 0.12) * 0.7)
        if 0.42 + k * 0.03 < x < 0.74 + k * 0.02:
            env += 0.18
        jitter = ((i * 7919 + k * 104729) % 97) / 97
        out.append(round(max(0.14, min(1, env * (0.62 + 0.38 * jitter))), 2))
    return out


def clock(seconds):
    return f'{int(seconds) // 60}:{int(seconds) % 60:02d}'


def record(x, job):
    now, at = 2, 0.45
    title, detail, cover, tint, length = RELEASE_TRACKS[now]
    data = [{'title': t, 'detail': d, 'tint': c, 'length': n, 'wave': track_wave(k)} for k, (t, d, _, c, n) in enumerate(RELEASE_TRACKS)]
    covers = ''.join(f'<img class="g-np-cover{" is-on" if k == now else ""}" src="{src}" alt="" loading="lazy" decoding="async">' for k, (_, _, src, _, _) in enumerate(RELEASE_TRACKS))
    played = int(at * WAVE_BARS)
    bars = ''.join('<span%s style="transform:scaleY(%s)"></span>' % (' class="is-played"' if i < played else '', h) for i, h in enumerate(data[now]['wave']))
    elapsed = length * at
    return (f'<div class="g g-record" data-record><div class="g-disc"><span class="g-label">Bana<br>Records</span></div><span class="g-sheen"></span><span class="g-arm"></span>'
            f'<div class="g-player" style="--tint:{tint}" data-tracks="{e(json.dumps(data))}" data-now="{now}" data-at="{at}">'
            f'<div class="g-np-head"><span>Playing from <b>Release system</b></span><span class="g-np-count">{now + 1} / {len(RELEASE_TRACKS)}</span></div>'
            f'<div class="g-np-row"><div class="g-np-art">{covers}</div>'
            f'<div class="g-np-meta"><b class="g-np-title">{e(title)}</b><span class="g-np-artist"><span class="g-np-by">Bana Records · </span><span class="g-np-detail">{e(detail)}</span></span></div>'
            '<span class="g-np-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>'
            f'<div class="g-np-wave" aria-hidden="true">{bars}<i class="g-np-head-line"></i></div>'
            f'<div class="g-np-time"><span data-elapsed>{clock(elapsed)}</span><span data-left>-{clock(length - elapsed + 0.999)}</span></div>'
            f'<div class="g-np-controls" aria-hidden="true">{icon("shuffle", "g-ic-dim")}{icon("prev")}'
            f'<span class="g-np-play">{icon("play", "g-ic-play")}{icon("pause", "g-ic-pause")}</span>'
            f'<span class="g-np-next">{icon("next")}</span><span class="g-np-repeat">{icon("repeat")}</span></div>'
            '</div></div>')


# Carlos Thornten: the documentary, as a short reel of real shots with lower thirds (archive).
def film(x, job):
    shots = [
        (x['film_image'], 'Documentary · 18 minutes', '20 Years of Excellence'),
        ('/assets/images/carlos/carlos-team-talk.jpg', 'Producer &amp; Director', 'Story, camera, sound and edit'),
        ('/assets/images/media/embassy-nba-presentation.jpg', 'Premiere', 'Presented at the U.S. Embassy'),
    ]
    imgs = ''.join(f'<img class="g-shot{" is-on" if i == 0 else ""}" src="{e(src)}" alt="" decoding="async"{" loading=lazy" if i else ""}>' for i, (src, _, _) in enumerate(shots))
    data = e(json.dumps([{'kicker': k.replace('&amp;', '&'), 'title': t} for _, k, t in shots]))
    ticks = ''.join(f'<i style="--t:{i / 3:g}"></i>' for i in range(1, 3))
    return (f'<div class="g g-film" data-film="{data}"><div class="g-frame">{imgs}<span class="g-grain"></span></div>'
            f'<div class="g-lower"><small>{shots[0][1]}</small><b>{e(shots[0][2])}</b></div>'
            '<p class="g-rec"><i></i>REC · Documentary</p>'
            f'<span class="g-scrub"><b></b>{ticks}</span>'
            '<p class="g-tc" data-timecode>00:00:00:00</p></div>')


# WSG outreach: eight people, six countries, no shared native language (archive).
NETWORK_WORDS = [('Health', 'en'), ('Zdrowie', 'pl'), ('ጤና', 'am'), ('Santé', 'fr'), ('Gesundheit', 'de'), ('Salud', 'es')]
NETWORK_TASKS = ['Team leadership', 'Workshop planning', 'Clinic coordination', 'Health material, simplified', 'Cross-cultural communication', 'Field logistics']


def network(x, job):
    nodes = [(70, 60), (300, 50), (330, 180), (260, 290), (80, 280), (30, 170)]
    lines = ''.join(f'<line pathLength="1" x1="180" y1="170" x2="{a}" y2="{b}" style="--i:{i}"/>' for i, (a, b) in enumerate(nodes))
    ring = ''.join(f'<line pathLength="1" class="g-ring" x1="{nodes[i][0]}" y1="{nodes[i][1]}" x2="{nodes[(i + 1) % 6][0]}" y2="{nodes[(i + 1) % 6][1]}" style="--i:{i + 6}"/>' for i in range(6))
    dots = ''.join(f'<circle class="g-node" cx="{a}" cy="{b}" r="13" style="--i:{i}"/>' for i, (a, b) in enumerate(nodes))
    data = e(json.dumps({'nodes': nodes, 'words': NETWORK_WORDS, 'tasks': NETWORK_TASKS}))
    return (f'<div class="g g-network" data-network="{data}"><svg viewBox="0 0 360 340">{lines}{ring}{dots}<circle class="g-lead" cx="180" cy="170" r="22"/>'
            '<circle class="g-pulse" r="6" cx="0" cy="0" style="transform:translate(180px,170px)"/></svg>'
            '<div class="g-words"><span class="g-word" lang="en">Health</span></div>'
            f'<p class="g-net-task">{e(NETWORK_TASKS[0])}</p>'
            '<p class="g-net-note">Eight-person team · six countries · no shared native language</p></div>')


GRAPHICS = {'pipeline': pipeline, 'journey': journey, 'ledger': ledger, 'boarding': boarding, 'marquee': marquee, 'feed': feed, 'record': record, 'film': film, 'network': network}


def render(x, job):
    return GRAPHICS[x['graphic']](x, job)
