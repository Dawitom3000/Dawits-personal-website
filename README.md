# Dawit A. Feleke portfolio

Content baseline updated on 1 December 2026 from the current Product Manager CV and portfolio documents. The portfolio now leads with product planning, user workflows, AI operations, and software delivery. Future Quest, Aquila, and Pinnacle CRM are the three leading projects in the live site’s six-row work layout; all six product and technical projects and the earlier archive remain available.

This is a content update in the local repository. It has not been committed, pushed, or deployed. The current live homepage layout and exact live-site CSS and JavaScript were restored as the visual baseline. Product content and health outreach remain applied. Historical publication evidence in older docs describes the previous release.

## Content sources

- content/site.json: hero, shared positioning, About summary, Contact copy, and footer.
- content/resume.json: identity, experience, studies, skills, and shared CV content.
- content/projects.json: six project case studies with contribution, delivery status, imagery, and evidence.
- content/archive.json: earlier business, media, and community work.
- content/templates/: existing HTML shells and detailed archive pages.
- scripts/build_product_exercise.py: the independent proposed discovery exercise.
- scripts/build_site.py: page generation, navigation labels, capabilities, and other presentation copy.

## Front-end structure

- style.css: site-wide styles, including the career timeline on the homepage (the "Career ledger" section).
- assets/css/experience.css: role chapters and their signature graphics. assets/css/board.css: the split-flap boards (Headway pass and results board).
- assets/js/main.js: page behaviour (header, reveals, career timeline playback, hero thread, zoom dialog). assets/js/pager.js: the homepage role chapters as pages (one swipe, one chapter). assets/js/graphics.js: the role graphics.
- scripts/experience_graphics.py renders the graphics' markup; docs/*-plan.md hold the design notes (chapter pager, boarding pass, motion rules).
- Motion is optional: everything is complete without JavaScript or with reduced motion, and `scripts/check_site.py` enforces that.

The CV source matches the current Product Manager version. Completed studies remain Software Engineering and management-related subjects at WSG University, 2018-2021, without unconfirmed degree titles. Team projects retain shared attribution.

## Build and verify

Use a Python virtual environment and install scripts/requirements.txt, then run:

    python scripts/build_cv.py
    python scripts/build_site.py
    python scripts/check_site.py

The existing workstation environment at /Users/dawitfeleke/Desktop/Product_Manager_Application_2026/.venv/bin/python can run these scripts.

The CV builder creates a two-page PDF in output/pdf/, copies it to assets/Dawit_Feleke_CV.pdf, and renders its exact pages into assets/cv/. The website CV uses the same shared content. The portfolio document is assets/Dawit_Feleke_Product_Portfolio.pdf.

The site has no application runtime dependencies. Serve the repository root using a static HTTP server or host the generated HTML and linked assets. Source files and build scripts are not required by the browser.

## Redesign handoff

The handoff document, content export, current source, assets, and portable website package are in:

/Users/dawitfeleke/Desktop/Portfolio_Content_Update_2026-12-01/handoff

The pre-update working files are backed up in:

/Users/dawitfeleke/Desktop/Portfolio_Content_Update_2026-12-01/Website_Before_Content_Update.zip

See docs/content-update-2026-12-01.json for the change record and verification limits.

The next phase can redesign the UI and UX while preserving the factual content, routes, working downloads, and clear distinction between delivered work and the independent proposed exercise. The current checker asserts an unchanged interaction-script hash; replace that design freeze with behavior checks when redesigning interactions.

## Routes and publication

Preserve /, /work/, /about/, /cv/, /contact/, /notes/, all existing case study routes, and /work/stress-support-discovery/. Aquila retains /work/akilla/ for URL compatibility.

The public domain metadata remains https://dawitfeleke.com. Historical hosting uses GitHub Pages on gh-pages; verify current settings before release. Publish generated HTML, linked assets, style.css, robots.txt, sitemap.xml, and 404.html together. Browser layout and interaction checks remain required for a redesigned release.
