# Project handoff: dawitfeleke.com

Written 9 Dec 2026. Everything below was checked against the repository and the live site on that date.

## 1. At a glance

| | |
|---|---|
| What | Personal portfolio of Dawit A. Feleke (product management and delivery) |
| Live site | https://dawitfeleke.com (served by GitHub Pages) |
| Repository | https://github.com/Dawitom3000/Dawits-personal-website |
| Working folder | `/Users/dawitfeleke/Dawits-personal-website` |
| Source branch | `site-redesign-2026-12` (latest source commit `f80b1b5`) |
| Live branch | `gh-pages` (latest deploy commit `3c5b408`) |
| `main` | Untouched. It still holds the older 2026 release (last merge: PR #1). Nothing has been merged back from the redesign yet. |
| Technology | A static site. Python scripts generate plain HTML. No framework, no server, no database. |
| Pages | 29 HTML pages (home, work, about, contact, CV, notes, 9 experience pages, 13 work and archive case pages, 404) |
| Status | Everything requested so far is built, tested and deployed. Nothing is waiting to be committed except the local `.claude/` helper folder (not part of the site). |

## 2. Important: source branch versus live branch

There are two kinds of commits and they live on different branches.

- **Source** (`site-redesign-2026-12`): the scripts, content files, templates and the generated pages. This is where you work.
- **Live** (`gh-pages`): only the finished site files, with no scripts or content sources. GitHub Pages serves this branch.

Pushing to the source branch does **not** change the website. Only a push to `gh-pages` does (see section 6).

## 3. Folder map

```
Dawits-personal-website/
├── index.html, 404.html          GENERATED. Home page and not-found page.
├── about/ contact/ cv/ notes/    GENERATED. One index.html per page.
├── work/<project>/               GENERATED. Case study pages (13 of them).
├── experience/<company>/         GENERATED. The 9 full-role pages.
├── style.css                     HAND-WRITTEN. Site-wide styles (header, hero, timeline, cards, footer).
├── sw.js                         GENERATED. Service worker (offline/repeat-visit caching). Do not edit by hand.
├── _headers                      HAND-WRITTEN. Cache rules, used only by Cloudflare Pages.
├── robots.txt, sitemap.xml       GENERATED / static.
│
├── content/                      WHERE THE WORDS LIVE. Edit text here, then rebuild.
│   ├── site.json                 Hero, positioning, About summary, Contact copy, footer.
│   ├── resume.json               Identity, experience, studies, skills (also feeds the CV PDF).
│   ├── experience.json           The 9 roles shown as chapters on the home page.
│   ├── projects.json             The 6 featured project case studies.
│   ├── archive.json              The 6 earlier-work case studies (documentaries, Headway, Bana, etc.).
│   └── templates/                HTML shells the build fills in (home, work, about, case, notes, archive-*).
│
├── scripts/                      THE BUILD.
│   ├── build_site.py             Main generator: pages, navigation, image resizing, sitemap, sw.js.
│   ├── experience_graphics.py    Markup for each role's animated graphic.
│   ├── build_cv.py               Makes the two-page CV PDF and its page images.
│   ├── build_product_exercise.py The proposed discovery exercise page.
│   ├── check_site.py             The test suite (links, assets, content rules, motion rules).
│   ├── fetch_fonts.py            Downloads fonts into assets/fonts (already run; only needed to add fonts).
│   ├── measure_speed.py          Compares load speed of GitHub Pages versus other hosts.
│   └── requirements.txt          reportlab, PyMuPDF, Pillow, beautifulsoup4.
│
├── assets/
│   ├── css/experience.css        HAND-WRITTEN. Role chapters and their graphics.
│   ├── css/board.css             HAND-WRITTEN. Split-flap boards (Headway pass and results).
│   ├── js/main.js                HAND-WRITTEN. Header, reveals, career timeline, hero, zoom viewer.
│   ├── js/pager.js               HAND-WRITTEN. Home chapters as pages (one swipe, one chapter).
│   ├── js/graphics.js            HAND-WRITTEN. Every role graphic's animation.
│   ├── fonts/                    Self-hosted fonts. base.css loads on every page; chapter-*.css load on demand.
│   ├── images/                   Original photos and logos (the source of truth).
│   ├── images/_opt/              GENERATED. Resized WebP copies the pages actually use. Safe to delete; the build recreates them.
│   ├── images/community-outreach-source/   24 MB of raw originals. Never published.
│   ├── cv/                       GENERATED. CV page images for the CV preview.
│   └── Dawit_Feleke_CV.pdf, Dawit_Feleke_Product_Portfolio.pdf, Dawit-A-Feleke-Portfolio.pdf
│
├── docs/                         NOTES AND PLANS.
│   ├── HANDOFF.md                This file.
│   ├── cloudflare-setup.md       Step-by-step guide to move hosting to Cloudflare Pages.
│   ├── chapter-pager-plan.md     Design of the home chapter pager.
│   ├── experience-motion-plan.md Motion rules for the graphics.
│   ├── headway-pass-plan.md, aquila-board-plan.md   Design notes for those graphics.
│   ├── REVIEW.md                 Earlier content review (October). Partly out of date; see section 9.
│   └── *.json                    Old check results and deployment records. Historical only.
│
├── output/pdf/                   CV PDF built by build_cv.py.
├── README.md                     Short older overview (see section 9).
└── .claude/launch.json           Local preview server setting for the Claude app. Not part of the site; uncommitted.
```

"GENERATED" files are overwritten on every build. Change the content files, templates or scripts instead, never the generated pages.

## 4. How to build and test

1. Create a Python environment once, from the project folder:
   ```bash
   python3 -m venv .venv
   .venv/bin/pip install -r scripts/requirements.txt
   ```
   The environment used so far was in a temporary folder that may be gone, so make a fresh one. If you use `.venv`, add it to `.gitignore`.
2. Build and check:
   ```bash
   .venv/bin/python scripts/build_site.py
   .venv/bin/python scripts/check_site.py
   ```
   `build_cv.py` only needs running when the CV content changes. Expected result: "Built 29 HTML pages" and "Passed: 29 HTML pages ...".
3. Preview: serve the folder with `python3 -m http.server 8790` and open http://localhost:8790. The site needs no other software.

### Cache-busting token
`VERSION` near the top of `scripts/build_site.py` (currently `20261204-motion51`) is added to CSS and JS links so visitors get changes. Whenever you change `style.css` or anything in `assets/js/` or `assets/css/`, change that token everywhere it appears and rebuild:
```bash
grep -rl "20261204-motion51" scripts assets/js | xargs sed -i '' 's/20261204-motion51/20261204-motionNN/g'
```
(Use a higher number for NN each time.) Forgetting this means returning visitors may keep old styles.

## 5. Content rules (set by the owner)

- Content comes only from the CV and the archive data. Do not invent metrics, names or claims.
- Work locally first. Commit and deploy only when the owner says so.
- The display name is "Dawit A. Feleke"; formal identity metadata uses "Dawit Abebe Feleke".
- Studies are shown as Software Engineering and management-related subjects at WSG University, 2018 to 2021, with no unconfirmed degree titles.
- Motion is optional. Every page must be complete with JavaScript off or with reduced motion; `check_site.py` enforces this (for example it rejects `opacity: 0` outside rules that start with `html.motion`).

## 6. How to deploy

The live site is the `gh-pages` branch. The deploy copies only finished files into it.

1. Commit and push the source branch:
   ```bash
   git add -A . ':!.claude' && git commit -m "..." && git push origin site-redesign-2026-12
   ```
2. Check out the live branch in a separate folder (a "worktree"):
   ```bash
   git fetch origin gh-pages
   git worktree add -f /tmp/ghpages origin/gh-pages --detach
   ```
3. Copy the finished files in (from the project folder, with `R` as the project path):
   ```bash
   cd /tmp/ghpages
   for d in about contact cv notes work experience assets; do
     rsync -a --delete --exclude community-outreach-source/ --exclude aquila-original.jpg \
       --exclude htf-logo.svg --exclude carlos-sports.svg $R/$d/ $d/
   done
   cp $R/index.html $R/404.html $R/style.css $R/robots.txt $R/sitemap.xml $R/sw.js $R/_headers .
   ```
   Do not copy `scripts/`, `content/`, `docs/`, `output/` or the raw `community-outreach-source` photos.
4. Confirm every link and image in the copied files resolves, then commit and push:
   ```bash
   git add -A && git commit -m "Deploy: ..." && git push origin HEAD:gh-pages
   ```
5. Wait for the GitHub Pages build (`gh run list --branch gh-pages --limit 1` should say `completed success`), check the live pages match your local files, then remove the worktree: `git worktree remove --force /tmp/ghpages`.

`CNAME` (dawitfeleke.com) and `.nojekyll` already exist on `gh-pages`; leave them in place. To roll back, revert the last deploy commit on `gh-pages` and push.

The `gh-pages` branch still contains an old `package.json` and some `scripts/*.mjs` files from an earlier version. They are harmless and unused; they can be deleted in a deploy commit.

## 7. What the site contains

- **Home**: hero, then a "career ledger" timeline (9 roles, 13 organisations, 2019 to now) with playback, then the nine role chapters as full-screen pages (swipe or scroll one chapter at a time, keyboard supported), then contact. Each chapter shows the role title, one summary line, location and a large "Open the full role" button.
- **Chapters and their animated graphics**: Eagle Point AI (Aquila product board), Future Quest (student journey route), Pinnacle AI (CRM modules), Headway (boarding pass and results board), Next Level (scrolling text bands), EthioBallers (the "Playbook"), Bana Records (music player), Carlos Thornten (documentary photos), WSG outreach (language network).
- **Work**: six featured case studies plus the earlier archive (More page).
- **About, Contact, CV**: CV page previews the downloadable PDF.
- **Not on the site on purpose**: loading or progress bars in the graphics (removed at the owner's request on 8 Dec). Small bars remain only in the Aquila card and the Bana waveform.

## 8. Performance and hosting

Work done: self-hosted fonts (no outside connections), per-chapter font files loaded on demand, a service worker (network first for pages with a 3.5 second fallback, cache first for versioned files), module preloading, and (9 Dec) resized WebP copies of every photo. Images dropped from 17.7 MB to 4.9 MB across all pages; the home page downloads about 0.7 MB of images instead of 3.1 MB, and the first screen about 60 KB.

Motion safety: a boot script switches animations off if the page script has not confirmed within 8 seconds on a very slow connection; `main.js` turns them back on if it arrives later.

**The remaining slowness is the host, not the site.** From the owner's network GitHub Pages connects in 1 to 6 seconds and sometimes stalls much longer; Cloudflare connects in about 0.03 seconds. `docs/cloudflare-setup.md` is a complete, ready guide to move to Cloudflare Pages (about 30 minutes). It needs the owner to log in to Cloudflare and GoDaddy, which only they can do. Key facts:
- DNS is at GoDaddy (nameservers `ns51/ns52.domaincontrol.com`); four A records point to GitHub (185.199.108 to 111.153); `www` is a CNAME to `dawitom3000.github.io`. There are no email (MX) or text (TXT) records and DNSSEC is off.
- The GitHub Pages HTTPS certificate expires **2027-01-07**. GitHub renews it automatically while the DNS still points at GitHub. If DNS is moved to a proxy before the move to Cloudflare Pages is complete, renewal can fail.
- `_headers` already holds the caching rules Cloudflare Pages will use.
- `python3 scripts/measure_speed.py --rounds 12` compares hosts.

## 9. Known loose ends and honest caveats

1. **Nothing is merged to `main`.** All redesign work is on `site-redesign-2026-12`. Decide whether to open a pull request into `main` so the default branch matches what is live.
2. **Outdated documents.** `README.md` still says changes "have not been committed, pushed or deployed" and mentions a workstation environment path; `docs/REVIEW.md` and the dated `docs/*.json` files describe the October and early-December releases, including the older "Web × Systems" positioning. The live site now positions the owner as a product manager. Treat them as history and update or delete them.
3. **Repository size.** About 305 MB of working files (mostly images, plus 24 MB of raw outreach photos and PDFs). Consider moving the raw photos out of git history if cloning becomes slow.
4. **Frame rate was not measured.** The preview pane in the Claude app throttles animation, so smoothness gains from the 9 Dec optimization are based on what the changes remove (constant repaints), not on a measured frames-per-second figure. Test on a real phone and laptop.
5. **Temporary build environment.** The Python environment used in earlier sessions lived in a temporary folder. Recreate it (section 4).
6. **Unused branches** on GitHub (`codex-portfolio-backup`, `codex/publish-web-systems-portfolio`) are leftovers from an earlier tool; local `deploy-*` branches are old deploy snapshots. Safe to prune once you are confident nothing is needed.

## 10. Suggested next steps (in order of value)

1. Move hosting to Cloudflare Pages using `docs/cloudflare-setup.md`. This fixes the slow loading seen from the owner's network.
2. Merge the redesign into `main` through a pull request and make `main` the single source of truth.
3. Refresh or remove `README.md` and the October review documents.
4. Test on a real phone and a slower connection, especially the home chapters and the Next Level, Carlos and Bana graphics.
5. Clean up the stale files on `gh-pages` and the unused branches.

## 11. Recent history (newest first)

| Source commit | What changed |
|---|---|
| `f80b1b5` | Next Level: removed the tilt on the orange text band so rows no longer overlap |
| `669f869` | Speed: resized WebP photos, lighter animations, single-pass scroll measuring |
| `839235b` | Removed progress bars from the cycling graphics |
| `719c10a` | Keep animations on slow connections (8 second safety timer) |
| `2826762` | Chapters: prominent "Open the full role", one-line summary, fuller graphics |
| `d0c7ac7` | Prepared the move to Cloudflare Pages (caching rules, guide, speed script) |
| `b94a5b8` | Simplified the front pages: details move behind a click |

Earlier work in this redesign (all deployed): Bana player, Headway boarding pass and results board, career ledger timeline with playback, one-swipe chapter pager, EthioBallers Playbook, self-hosted fonts and service worker.


## AI-generated assets (Higgsfield)

Nine abstract chapter backdrops, made 9–10 Dec 2026 with Higgsfield model `gpt_image_2_6` (GPT Image 2.6), 16:9, 2K, default quality was low (blurry), so seven of them were remade on 10–11 Dec with `--quality high` (2 credits each). Pinnacle AI and WSG outreach still use the first, softer low-quality versions (1.25 credits each). Total spent on backdrops: 25.25 credits. They are textures only: no people, text or logos, and nothing that stands for real work. Sources are in `assets/images/backdrops/<slug>.jpg (JPEG q86, shrunk from the 2688x1520 PNG that Higgsfield returns)`; the build makes small WebP copies (`assets/images/_opt/backdrops-*`). Each is shown behind its chapter's graphic (`.xp-backdrop` in `assets/css/experience.css`), drifting slowly with a transform and paused off screen.

To regenerate one: `higgsfield generate create gpt_image_2_6 --prompt "<prompt>" --quality high --aspect_ratio 16:9 --resolution 2k --wait --json` (always pass `--quality high`; the default is `low`), download `result_url` to the file below.

| File | Job id | Prompt |
|---|---|---|
| `backdrops/bana-records.jpg` | `adff4e5c-0044-4e91-bf42-9694dfeb9393` | **HD** (quality high, 2K). Ultra-sharp macro render of a black vinyl record surface: hundreds of razor-crisp concentric grooves sweeping across the frame, a bright crimson (#d7263d) rim of light catching the groove edges, long specular arc highlights, deep burgundy (#2a0f1a) shadows, fine dust, strong micro-contrast, looks like a high-end studio macro photograph. Pure abstract: no text, no letters, no logos, no people, no objects. Keep the centre slightly calmer and darker (or lighter for light themes) so text can sit on top. Cinematic, editorial, premium. |
| `backdrops/carlos-thornten.jpg` | `fd562f95-1817-427b-bf09-b67b0ccedd0e` | **HD** (quality high, 2K). Ultra-sharp cinematic render: crisp horizontal anamorphic lens-flare streaks in warm amber gold (#f2b55a) across a near-black space, sharp hexagonal bokeh highlights in the background, shafts of volumetric light with fine dust particles, strong film grain, documentary night-arena mood, high micro-contrast. Pure abstract: no text, no letters, no logos, no people, no objects. Keep the centre slightly calmer and darker (or lighter for light themes) so text can sit on top. Cinematic, editorial, premium. |
| `backdrops/eagle-point-ai.jpg` | `963186b0-9a1b-47ba-b007-1faa4559cb27` | **HD** (quality high, 2K). Ultra-sharp abstract render of a precise isometric data grid: blue-black (#0d1117) space with crisp glowing blue (#2f81f7) hairlines, small sharp network nodes connected by fine lines, layered translucent glass panels at different depths with shallow depth of field, tiny bright particles, engineered and calm, high micro-contrast. Pure abstract: no text, no letters, no logos, no people, no objects. Keep the centre slightly calmer and darker (or lighter for light themes) so text can sit on top. Cinematic, editorial, premium. |
| `backdrops/ethioballers.jpg` | `d8ee4dba-d33a-4f58-aa7d-4d0d510f4e1e` | **HD** (quality high, 2K). Ultra-sharp macro render of a glossy dark hardwood court floor in deep brown-black (#1a120c), crisp burnt-orange (#e8742d) painted court lines sweeping in large graceful arcs, visible wood grain, sharp reflections and a soft pool of light, shallow depth of field at the edges, high-end sports editorial look. Pure abstract: no text, no letters, no logos, no people, no objects. Keep the centre slightly calmer and darker (or lighter for light themes) so text can sit on top. Cinematic, editorial, premium. |
| `backdrops/future-quest.jpg` | `b72247a7-db88-49e1-b8d3-1ace3a6ea2e6` | **HD** (quality high, 2K). Ultra-sharp abstract render of a topographic contour map on warm cream paper (#fff4e8): hundreds of fine crisp terracotta (#c96a2c) contour lines flowing like terrain and journey paths, delicate paper fibre texture, soft long shadows and a faint warm light wash, optimistic and elegant, high-end editorial print look. Pure abstract: no text, no letters, no logos, no people, no objects. Keep the centre slightly calmer and darker (or lighter for light themes) so text can sit on top. Cinematic, editorial, premium. |
| `backdrops/headway.jpg` | `a6b1b96c-511a-4308-8480-7a7d37159f2a` | **HD** (quality high, 2K). Ultra-sharp abstract render of flight paths: deep navy (#133a6b) space with fine luminous coral (#e4574a) and white arcs crossing like aircraft trajectories over a faint precise grid, layered translucent glass planes with crisp edges, tiny sharp stars, subtle gradient horizon glow, high micro-contrast, travel and departure mood. Pure abstract: no text, no letters, no logos, no people, no objects. Keep the centre slightly calmer and darker (or lighter for light themes) so text can sit on top. Cinematic, editorial, premium. |
| `backdrops/next-level-marketing.jpg` | `4df263d4-e515-4f6e-b426-eaa7a8521f5d` | **HD** (quality high, 2K). Ultra-sharp, high-detail abstract architectural render for a premium marketing brand. Matte black anodized aluminium louvers in a precise diagonal repeating pattern, razor-crisp edges and brushed-metal micro-texture, with hard-edged beams of molten orange light (#ff5a1f) slicing between the slats and catching specular highlights on every edge. Deep black shadows, strong micro-contrast, fine controlled film grain, shallow depth of field only at the far corners. Looks like a high-end 3D studio render, cinematic and editorial. Pure abstract: no text, no letters, no logos, no people, no objects. Keep the centre slightly darker and calmer so white text can sit on top. |
| `backdrops/pinnacle-ai.jpg` | `48729b63-b6f0-4dd8-8fe0-493095051779` | Abstract clean light backdrop. Pale mint white (#f4f8f7) with soft teal (#1d8a7a) translucent layered planes and faint grid lines, subtle depth and shadow, calm business-systems mood, fine grain. Pure abstract: no text, no letters, no logos, no people, no objects. Low contrast so text can sit on top. |
| `backdrops/wsg-community-outreach.jpg` | `13c83416-282c-4404-aa6d-0f8a88e458a2` | Abstract light airy backdrop. Pale aqua white (#eef7f6) with soft teal (#1f8f86) overlapping translucent circles like a network connecting, subtle depth, fine grain, warm and open community mood. Pure abstract: no text, no letters, no logos, no people, no objects. Low contrast so text can sit on top. |
