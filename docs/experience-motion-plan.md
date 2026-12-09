# Experience graphics: motion and content redesign (3 Dec 2026)

Builds on the Aquila board (docs/aquila-board-plan.md). Every role's signature graphic gets the same treatment.

## Shared rules
1. **Real content.** Text comes from the CV (content/resume.json), the archive case studies (content/archive.json) or photos the site already uses. Nothing is invented: no client names and no new metrics. Illustrative movement keeps its "Illustrative" note.
2. **A story beat, not a loop.** Each graphic shows how the work actually flowed: a student moving through a journey, stock moving between branches, a release moving through quality gates. It advances in beats you can follow.
3. **Smooth by construction.** Only `transform` and `opacity` animate (plus SVG stroke on small paths). Moves use the critically damped spring from the Aquila board. Nothing animates `left`, `top` or `width`.
4. **Runs only when seen.** A shared scheduler pauses each graphic when it's off screen, when its homepage chapter is inactive, or when the tab is hidden. It waits for the entrance to finish. Continuous motions (record, marquee) ease down to a stop instead of freezing.
5. **Complete at rest.** With no JavaScript or with reduced motion, every graphic is a finished, readable still.

## Per role
| Role | Today | Redesign | Content source |
|---|---|---|---|
| Future Quest (journey) | Route draws once, stops pop | A student dot travels stop to stop along the route, which lights up behind it. A small app card above shows each step. It loops after Apply. | CV: opportunity discovery, study resources, consultations, application support; launched 2024 |
| Pinnacle AI (ledger) | Bars wobble forever, a dot hops | A live CRM: a highlight slides between the real modules. Each beat does that module's job: a purchase fills the Warehouse, a transfer token flies Warehouse → Branch, a sale drains a branch. An activity log slides in newest-first. | CV: multi-branch CRM covering purchasing, stock, transfers, sales, customer records |
| Headway (boarding pass) | Plane animates `left`, jumps back | The plane flies a client's journey (Consultation → Admission → Visa → Departure) along the dashed route with spring stops. Stage labels light up, and the stamp thumps on Departure. | Archive: education and visa journeys, admissions and processing; CV: seven-person team, July 2021 |
| Next Level (bands) | Fixed-speed linear marquee | Bands carry the real work. They drift and speed up with page scroll, with a slight lean, then ease back. | CV: led marketing managers and stakeholder communication; launched the company website (content, information structure, delivery) |
| EthioBallers (playbook) | Placeholder tiles scroll linearly, then swiped as a feed with no pictures | A half-court play: the four real content themes (Coaches, Training, Athletes, Youth development) are the players. The ball runs the play and scores; the score starts the follower counter (20+ to 6,000+). An arena-style scoreboard shows followers, 50K+ likes and the three-person creative team. No photos needed. | Archive: content themes; 20+ → 6,000+ followers; 50K+ likes; three-person team across editing, creative direction and digital marketing |
| Bana Records (record) | Disc spins at a constant rate, EQ loops | The turntable spins up when seen and spins down when it leaves. The tonearm swings on and off. The EQ follows the spin. A release-schedule card steps through Plan → Production → Quality gate → Release. | Archive: repeatable release system, release schedules, quality gates, visible work in progress |
| Carlos Thornten (film) | One still, slow pan | A documentary reel: three real shots cut between each other with a slow push-in, and lower-third titles change with each shot. A scrub bar has chapter marks. | Archive: "20 Years of Excellence", 18-minute documentary, produced and directed end to end, presented at the U.S. Embassy to international sport leaders |
| WSG outreach (network) | Lines draw, word loop on a timer | A pulse travels from the lead to each teammate in turn. Each node pops and "Health" switches to that teammate's language in sync. The current activity is shown under it. | Archive: eight people, six countries, no shared native language; workshops, clinic coordination, public health material |

## Build
- New `assets/js/graphics.js` (imported by main.js) holds the shared spring, scheduler and text swap, plus one small engine per graphic. The Aquila engine moves there too.
- Markup stays in scripts/experience_graphics.py, styles in assets/css/experience.css.
- Test each graphic on its role page and in its homepage chapter, at desktop, short-laptop and phone sizes.

## Motion engine (9 Dec 2026 code pass)

- **One clock.** `assets/js/graphics.js` has a single `requestAnimationFrame` loop (`frameClock`). Every graphic's timing (`onBeats`, `onFrames`, `later()` which replaces `setTimeout`, and the Headway pointer tilt) registers with it. It uses delta time, so speed is the same at 60, 90 or 120 Hz; timers wait while the tab is hidden; the loop sleeps when nothing is on screen and one 250 ms check wakes it. There are no other polling timers.
- **Spring presets** (all critically damped): `snappy` 0.4 s, `smooth` 0.55 s, `gentle` 0.75 s, `heavy` 1.1 s. Use `spring("smooth")` for WAAPI easings and `follow(v, vel, target, "snappy", dt)` in frame loops.
- **Compositor-only moves.** The Pinnacle module pill is moved and resized with `transform` (no width/height animation); the Headway light follows the pointer as one fixed-size spot moved by transform; the hero rail dot uses `translate`, not `left`. The Headway tilt reads sizes once (on resize), never per frame.
- **Gotcha.** After changing JS, bump `VERSION` and clear the service worker in the browser (or use a private window), otherwise the browser can keep serving the old file. Check modules with `node --check` on a copy named `.mjs`; checking the `.js` file directly misses duplicate-name errors.
