# Parked pages

Nothing in this folder is published: Cloudflare serves only `website/`.

- `for-teams.html`: the "For businesses" page. `build_website.js` keeps its prices, menu and footer current while it is here.
- `for-teams-home-section.html`: the matching section of the home page.

## Bringing the page back

1. In `tools/practice_constants.json`, set `training.shown` to `true`.
2. Move the page: `git mv parked/for-teams.html website/for-teams.html`
3. Paste `for-teams-home-section.html` into `website/index.html`, just before `</main>`, and delete the parked copy.
4. Delete the three `/for-teams` lines from `website/_redirects` (or the whole file, if nothing else is in it).
5. In `website/404.html`, add this to the menu after Fees:

   ```html
           <li><a href="/for-teams">For businesses</a></li>
   ```

6. In `website/_headers`, add this after the `/fees` rule:

   ```
   /for-teams
     Cache-Control: public, max-age=300, must-revalidate
   ```

7. In `website/sitemap.xml`, add this after the `/fees` entry:

   ```xml
     <url>
       <loc>https://simonparker.com/for-teams</loc>
       <lastmod>2026-10-17</lastmod>
       <changefreq>monthly</changefreq>
       <priority>0.7</priority>
     </url>
   ```

8. Run `node tools/build_website.js`, which puts the menu and footer links back on every page, then `python3 tools/verify.py`, which fails if any step was missed.
