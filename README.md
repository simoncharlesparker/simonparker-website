# Simon Parker Therapy Website

Source for [simonparker.com](https://simonparker.com), the web presence for Simon Parker Therapy, LLC. Private practice based in Pittsburgh with telehealth in Pennsylvania and California.

## What's here

- `website/` — the static site served to visitors. 9 HTML pages, `styles.css`, `robots.txt`, `sitemap.xml`, `_headers`, `favicon.svg`, and the `images/` folder (including the Open Graph card)
- `tools/` — build and verification scripts
  - `practice_constants.json` is the single source of truth for identity, licensing, contact, framework, and fee details
  - `practice_constants.js` and `practice_constants.py` expose the JSON to Node and Python build scripts
  - `build_website.js` re-renders shared nav and footer blocks into each HTML page
  - `build_clinical_forms.js` generates the `.docx` files in `clinical_forms/` (intake, screeners, ROI, superbill, treatment plan, progress note)
  - `build_docs.js` generates five `.docx` files in `compliance/` (GFE, NPP, IC, HIPAA Risk, Breach Plan). The Telehealth Consent currently lives in `compliance/` as a hand-built file; folding it into this script is a small follow-up.
  - `verify.py` runs 300+ consistency and integrity checks across the site
- `clinical_forms/` and `compliance/` — generated `.docx` paperwork the practice uses with clients
- `wrangler.jsonc` — Cloudflare Workers configuration: serves `website/` as static assets, with `website/404.html` for missing URLs
- `netlify.toml` — left over from the original Netlify setup. Nothing reads it now; `tools/verify.py` still checks its publish directory

## Preview locally

The site is plain static HTML, no build step required to view.

```bash
# From the repo root
cd website && python3 -m http.server 8000
# Then visit http://localhost:8000
```

## Make a change

1. Edit content in `website/*.html` or the SSOT at `tools/practice_constants.json`.
2. If you touched the SSOT or shared nav/footer, rebuild:
   ```bash
   node tools/build_website.js
   ```
3. Run the verifier to catch drift:
   ```bash
   python3 tools/verify.py
   ```
4. Commit, push, and merge to `main` through a pull request. Cloudflare Workers Builds builds the commit and deploys it to simonparker.com; the result shows on the commit in GitHub as the "Workers Builds: simonparker-website" check. The live site matches `main`. Pushes to other branches also get a Workers Builds check; whether those only make previews depends on the production-branch setting in the Cloudflare dashboard, which can't be seen from this repo. Until that's confirmed, treat any push as possibly public.

## Stack

- Hosting: Cloudflare Workers, static assets only (`wrangler.jsonc`), deployed by Workers Builds from GitHub. Checked 24 Nov 2026: every recent commit carries a "Workers Builds: simonparker-website" check from Cloudflare's GitHub app, the live site answers with `server: cloudflare` and no Netlify headers, and its pages match `main`.
- DNS: Cloudflare
- Forms: Web3Forms, with clinical correspondence moving to the SimplePractice portal after intake
- Fonts: Google Fonts (Lora and Inter)
- Analytics: Cloudflare Web Analytics (cookie-free beacon; token in `tools/practice_constants.json`)

## Content license

All copy and images © Simon Parker Therapy, LLC. The repository is public on GitHub (checked 24 Nov 2026), so keep anything private out of tracked files.
