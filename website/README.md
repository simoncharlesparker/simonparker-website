# Simon Parker Therapy: Website

Static site for Simon Parker Therapy, LLC (Pittsburgh, PA). Live at https://simonparker.com.

## Pages
- `index.html`: Home
- `about.html`: About Simon (with portrait)
- `approach.html`: The Approach (CBC + IPT)
- `fees.html`: Fees and payment
- `faq.html`: Frequently asked questions
- `contact.html`: Contact form and details
- `privacy.html`: Website privacy policy
- `notice-of-privacy-practices.html`: Notice of Privacy Practices. The text comes from `tools/notice_of_privacy_practices.js`, which also builds the client document. Edit it there.

Shared styles live in `styles.css`. Fonts are loaded from Google Fonts (Cabin). The stylesheet is cached for a week, so change the `?v=` date on every page's `styles.css` link whenever it changes. No build step required. Open any page in a browser.

## Images
The `/images/` folder contains three versions of Simon's headshot:
- `simon-parker.jpg`: full-size (1600px on longest edge), used as a reference.
- `simon-parker-portrait.jpg`: 720×960 (3:4) portrait for the About page.
- `simon-parker-thumb.jpg`: 480×480 square thumbnail for the Home page "About me" card.

To regenerate these from a new source photo, drop the new file at `images/source.jpg` and run the project's `process_headshot.py` script (in the session working folder). It crops, resizes, and saves all three variants with conservative JPEG quality.

## Positioning
The site speaks to two groups:
1. **High-functioning professionals** quietly unravelling.
2. **Veterans, active-duty service members, and first responders** carrying combat-related PTSD, complex trauma, moral injury, and burnout.

The tone is warm, direct, and British. See `Practice_Voice_and_Bio.md` for the voice guide and bio variants.

## Compliance & hosting notes
- Hosting: Cloudflare Workers, serving this folder as static assets (see `wrangler.jsonc` and the root `README.md`).
- The contact form posts via `mailto:` as a placeholder. Replace with a HIPAA-compliant intake form (e.g., SimplePractice widget, JotForm HIPAA, or a Cloudflare Worker with BAA) before launch.
- Before go-live, confirm `info@simonparker.com` routes correctly and the practice phone `(412) 444-8753` is live.
- All pages include a 988 crisis link and a statement that the practice is not a crisis service.

## Deploy checklist
- [ ] Swap `mailto:` form for SimplePractice secure intake
- [ ] Point domain at host and enable HTTPS
- [ ] Set up email forwarding for `info@simonparker.com`
- [ ] Add analytics only if HIPAA-safe (avoid Google Analytics on clinical pages)
- [ ] Test all pages on mobile and desktop
- [ ] Confirm PA/CA license numbers display correctly in footer (the Texas licence is hidden from the site on purpose: `show_on_website: false` in `tools/practice_constants.json`)
