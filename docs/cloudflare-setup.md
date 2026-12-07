# Moving dawitfeleke.com to Cloudflare Pages (7 Dec 2026)

## Why
Measured from the owner's computer (`python3 scripts/measure_speed.py`), GitHub's servers connect in 1 to 6 seconds
and sometimes stall for 40 seconds, while Cloudflare connects in about 0.03 seconds every time (Vercel about 0.1).
The site's code is already light (about 700 KB, one origin, lazy fonts and images, a service worker for repeat
visits), so the remaining delay is the host. Cloudflare Pages serves the same static files from a nearby server.

## What stays the same
- The files (this repository's `gh-pages` branch) and how they are published: push to `gh-pages`.
- The address, the pages, the look. Nothing in the site changes.
- No email is affected: the domain has no mail (MX) or text (TXT) records today, and DNSSEC is off.

## Today's setup (checked 7 Dec 2026)
| What | Value |
|---|---|
| Registrar and DNS | GoDaddy (nameservers `ns51.domaincontrol.com`, `ns52.domaincontrol.com`) |
| `dawitfeleke.com` | four A records: 185.199.108.153, .109.153, .110.153, .111.153 (GitHub Pages) |
| `www.dawitfeleke.com` | CNAME to `dawitom3000.github.io` |
| GitHub Pages | branch `gh-pages`, custom domain on, HTTPS on; its certificate expires 2027-01-07 |

## Why Cloudflare Pages and not just a proxy in front of GitHub Pages
A proxy keeps GitHub as the origin, and GitHub renews its own HTTPS certificate by checking your DNS. Behind a proxy
that check can fail, and the certificate lapses on 2027-01-07. Cloudflare Pages has its own certificate and never
asks GitHub, and its caching rules live in the repository (`_headers`).

## Steps (about 30 minutes, mostly waiting)

### 1. Before you start
- Run `python3 scripts/measure_speed.py --rounds 12` a few times, at different moments, and keep the worst numbers (the "before"): GitHub is slow only some of the time.
- Make sure the latest site is deployed and that `_headers` is on the `gh-pages` branch (ask Claude to deploy it).
  Cloudflare reads `_headers` from the published files.

### 2. Create the Cloudflare account and add the domain
1. Sign up at cloudflare.com (free plan is enough).
2. Add a site: enter `dawitfeleke.com`, choose the **Free** plan.
3. Cloudflare scans GoDaddy and lists the records it found. Check that the four A records and the `www` CNAME are
   there, then continue. **Do not change nameservers yet.** Copy the two Cloudflare nameservers it shows you.

### 3. Create the Pages project and test it before touching DNS (no risk)
1. In Cloudflare: **Workers & Pages > Create > Pages > Connect to Git**. Authorize the GitHub app for the repository
   `Dawitom3000/Dawits-personal-website`.
2. Production branch: `gh-pages`. Framework preset: **None**. Build command: leave empty. Build output directory: `/`
   (or leave blank). Save and Deploy.
3. When it finishes you get an address like `https://dawits-personal-website.pages.dev`. Open it and click around.
4. Compare speed: `python3 scripts/measure_speed.py https://dawits-personal-website.pages.dev`. It should be
   clearly faster and steadier than the "before" numbers.

### 4. Point the domain at it
1. In the Pages project: **Custom domains > Set up a domain** and add `dawitfeleke.com`, then `www.dawitfeleke.com`.
   Cloudflare will offer to replace the old GitHub records; accept.
2. At **GoDaddy**: My Products > the domain > **DNS > Nameservers > Change nameservers > "I'll use my own
   nameservers"**, and enter the two Cloudflare nameservers from step 2. Save.
3. Wait. It is usually 10 to 60 minutes, at most a day. Cloudflare emails you when the domain is active, and the
   custom domain in the Pages project shows "Active" with a certificate.

### 5. Check it worked
- `python3 scripts/measure_speed.py` again. Aim for connection and TLS under 0.3 s, first byte under 0.8 s, total
  under 2 s, and no multi-second spikes.
- Open https://dawitfeleke.com and https://www.dawitfeleke.com; both should load over HTTPS.
- In the browser's developer tools (Network tab) the response header `server: cloudflare` should appear.

### 6. After a week of it working
- Optional: in the GitHub repository, Settings > Pages, remove the custom domain (or unpublish). Until then GitHub
  Pages quietly stays as a backup.

## Publishing afterwards (unchanged)
Push the built site to `gh-pages` as before. Cloudflare Pages deploys it automatically within a minute or two.
Because CSS and JavaScript are versioned (`?v=...`), a new build is a new URL and caches never serve stale code.
When you replace an image under the same file name, it can take up to 30 days to refresh everywhere; give the new
image a new name, or ask Claude to bump the cache version.

## If something goes wrong (undo)
At GoDaddy, set the nameservers back to **Default (GoDaddy)**: `ns51.domaincontrol.com` and `ns52.domaincontrol.com`.
GoDaddy still holds the original records (four GitHub addresses and the `www` CNAME), and GitHub Pages is still
serving, so the site returns to the old setup within minutes to hours. Nothing is lost.

## Good to know
- Free plan limits are far above this site's needs. No credit card is required.
- If you later set up email on this domain, add its MX and TXT records in Cloudflare's DNS tab (they are not
  needed today).
- The `_headers` file is ignored by GitHub Pages, so it is harmless there.
