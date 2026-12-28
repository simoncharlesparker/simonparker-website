// Build / regenerate the Simon Parker Therapy website pages from
// practice_constants.json.
//
// Each page in PAGES is
// edited IN PLACE. The build script looks for three kinds of markers and
// regenerates only the content between them:
//
//   <!--@c:KEY-->TEXT<!--/@c-->                  (inline single-value)
//   <!--@block:nav-->...<!--/@block:nav-->       (nav bar — sets active class)
//   <!--@block:footer-->...<!--/@block:footer--> (shared site footer)
//   <!--@block:notice-->...<!--/@block:notice--> (Notice of Privacy Practices)
//
// Everything outside these markers is left untouched, so page-specific
// prose and structure is safe to hand-edit.

const fs = require('fs');
const path = require('path');
const C = require('./practice_constants');
const NPP = require('./notice_of_privacy_practices');

const WEB = path.join(__dirname, '..', 'website');
const PARKED = path.join(__dirname, '..', 'parked');
const PAGES = ['index.html', 'about.html', 'approach.html', 'fees.html', 'for-teams.html', 'faq.html', 'contact.html', 'privacy.html', 'notice-of-privacy-practices.html'];

// Nav items carry both the file they live in on disk and the URL the site
// actually serves it at. Cloudflare Pages serves extensionless URLs and
// 307-redirects the .html forms to them, so an href of "about.html" costs a
// redirect hop on every internal click. `page` is the real filename, which is
// what buildPage() passes in and what the active-page match is keyed on;
// `href` is the served URL and is what ends up in the markup.
//
// The training page is the one page with a switch (training.shown). While it is
// false the page lives in parked/, which is not published, and its link is left
// out of every public page's nav and footer. It is still built, with its own
// link in place, so that it stays current and is ready to go back.
//
// The home URL is "/" rather than "index": Cloudflare 307s both /index.html
// and /index to /, so "/" is the only form that serves the homepage directly.
const TRAINING_PAGE = 'for-teams.html';
const NAV_ITEMS = [
  { page: 'index.html',      href: '/',           label: 'Home' },
  { page: 'about.html',      href: 'about',       label: 'About' },
  { page: 'approach.html',   href: 'approach',    label: 'Approach' },
  { page: 'fees.html',       href: 'fees',        label: 'Fees' },
  { page: 'for-teams.html',  href: 'for-teams',   label: C.training.nav_label },
  { page: 'faq.html',        href: 'faq',         label: 'FAQ' },
  { page: 'contact.html',    href: 'contact',     label: 'Get in touch', cta: true },
];

// Licences shown on the public site. A licence with show_on_website: false
// (Texas, which lapses on 31 Dec 2026 and is not taking clients) stays in
// practice_constants.json for the records and the generated documents, but
// is left out of every list, state name and footer the website build writes.
// There is deliberately no inline key for a hidden licence's number: a page
// that still carries one fails the build as an unknown key.
const PUBLIC_LICENSES = C.licenses.filter(l => l.show_on_website !== false);
const publicLicense = abbr => {
  const l = PUBLIC_LICENSES.find(x => x.abbr === abbr);
  if (!l) throw new Error(`No public licence for ${abbr}`);
  return l;
};

// Availability: one switch (availability.accepting_new_clients) picks the
// 'open' or 'closed' set of wording, and every <!--@c:avail_KEY--> marker on
// the site renders from it. The two sets must carry the same keys, or a flip
// of the switch would leave a marker with nothing to render.
const AVAIL = (() => {
  const a = C.availability;
  const open = Object.keys(a.open).sort().join(',');
  const closed = Object.keys(a.closed).sort().join(',');
  if (open !== closed) {
    throw new Error(`availability.open and availability.closed have different keys:\n  open:   ${open}\n  closed: ${closed}`);
  }
  const set = a.accepting_new_clients ? a.open : a.closed;
  return Object.fromEntries(Object.entries(set).map(([k, v]) => [`avail_${k}`, v]));
})();

// "(412) 444-8753" -> "+14124448753", for tel: links.
const PHONE_TEL = '+1' + C.contact.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

// Phone hours: "Friday, 9am–5pm ET", from contact.hours.
const clock = t => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`;
};
const HOURS = C.contact.hours;
const HOURS_TEXT = `${HOURS.day}, ${clock(HOURS.opens)}–${clock(HOURS.closes)} ET`;

// Map of KEY → current value, for <!--@c:KEY-->...<!--/@c--> replacements.
// Keys are intentionally a small, explicit vocabulary.
const INLINE = {
  legal_entity:       C.identity.legal_entity,
  clinician_full:     C.identity.clinician_with_credentials,
  npi:                C.registry.npi,
  lic_pa_full:        `${publicLicense('PA').profession} ${publicLicense('PA').number}`,
  lic_ca_full:        `${publicLicense('CA').profession} ${publicLicense('CA').number}`,
  lic_pa_number:      publicLicense('PA').number,
  lic_ca_number:      publicLicense('CA').number,
  phone:              C.contact.phone,
  email:              C.contact.email,
  email_mailto:       `mailto:${C.contact.email}`,
  hours:              HOURS_TEXT,
  hours_note:         HOURS.outside_hours_note,
  office_city:        C.contact.office_city,
  office_open_from:   C.contact.office_open_from,
  base_url:           C.contact.base_url,
  copyright_year:     String(C.brand.copyright_year_start),
  cbc_attribution:    C.frameworks.cbc.attribution,
  ipt_attribution:    C.frameworks.ipt.attribution,
  cbc_short:          C.frameworks.cbc.short,
  ipt_short:          C.frameworks.ipt.short,
  fee_50:             `$${C.fees.session_50min_price_usd}`,
  fee_consultation:   C.fees.consultation_label,
  intake_minutes:     String(C.fees.intake_minutes),
  // Training (B2B) line
  training_tagline:            C.training.positioning_tagline,
  training_half_day_price:     `$${C.training.workshop_half_day_price_usd.toLocaleString('en-US')}`,
  training_half_day_hours:     String(C.training.workshop_half_day_hours),
  training_full_day_price:     `$${C.training.workshop_full_day_price_usd.toLocaleString('en-US')}`,
  training_full_day_hours:     String(C.training.workshop_full_day_hours),
  training_max_participants:   String(C.training.workshop_max_participants),
  training_program_name:       C.training.program_name,
  training_program_sessions:   String(C.training.program_sessions),
  training_program_minutes:    String(C.training.program_session_minutes),
  training_program_group_max:  String(C.training.program_group_size_max),
  training_program_price:      `$${C.training.program_price_usd.toLocaleString('en-US')}`,
  training_program_pricing_note: C.training.program_pricing_note,
  training_in_person_metro:    C.training.delivery_in_person_metro,
  training_scoping_minutes:    String(C.training.scoping_call_minutes),
  states_short:       PUBLIC_LICENSES.map(l=>l.abbr).join(', '),
  states_long:        PUBLIC_LICENSES.length === 2
                        ? PUBLIC_LICENSES.map(l=>l.state).join(' and ')
                        : PUBLIC_LICENSES.map(l=>l.state).join(', ').replace(/, ([^,]*)$/, ', and $1'),
  footer_tagline:     C.taglines.footer_tagline,
  insurance_status:   C.taglines.insurance_status,
  // The same sentence without its leading "Insurance: ", for places that
  // already sit under an Insurance label or heading.
  insurance_status_body: C.taglines.insurance_status.replace(/^Insurance:\s*/, '').replace(/^./, c => c.toUpperCase()),
  niche_areas:        C.niche.areas_sentence,
  approaches:         C.niche.approaches_sentence,
  approaches_short:   C.niche.approaches_short,
  ...AVAIL,
  crisis_line:        '988', // just the digits (used inside tel: link and prose)
  licenses_string:    (() => {
                        const parts = PUBLIC_LICENSES.map(l=>`${l.state} (${l.profession} ${l.number})`);
                        if (parts.length <= 1) return parts.join('');
                        if (parts.length === 2) return parts.join(' and ');
                        return parts.slice(0,-1).join(', ') + ', and ' + parts.slice(-1);
                      })(),
};

// Block generators ---------------------------------------------------------

// `activeFile` is the filename on disk (e.g. 'about.html'), not the served
// URL, so the active-page match stays keyed on something that is unambiguous
// and that the caller already has.
function buildNav(activeFile, showTraining) {
  const items = NAV_ITEMS.filter(n => n.page !== TRAINING_PAGE || showTraining).map(n => {
    const cls = [];
    if (n.page === activeFile) cls.push('active');
    if (n.cta) cls.push('nav-cta');
    const attr = cls.length ? ` class="${cls.join(' ')}"` : '';
    return `        <li><a href="${n.href}"${attr}>${n.label}</a></li>`;
  }).join('\n');
  return [
    '<header class="site-header">',
    '  <div class="container">',
    '    <nav class="nav" aria-label="Primary">',
    `      <a href="/" class="brand">${C.identity.display_name}</a>`,
    '      <button class="nav-toggle" aria-expanded="false" aria-controls="nav-links" onclick="this.nextElementSibling.classList.toggle(\'open\');this.setAttribute(\'aria-expanded\',this.nextElementSibling.classList.contains(\'open\'));">Menu</button>',
    '      <ul class="nav-links" id="nav-links">',
    items,
    '      </ul>',
    '    </nav>',
    '  </div>',
    '</header>',
  ].join('\n');
}

function buildFooter(showTraining) {
  const licenseLinks = PUBLIC_LICENSES
    .map(l => `        <span class="footer-item">${l.state} ${l.profession} ${l.number}</span>`)
    .join('\n');
  return [
    '<footer class="site-footer">',
    '  <div class="container">',
    '    <div class="footer-grid">',
    '      <div>',
    `        <h3>${C.identity.legal_entity}</h3>`,
    `        <p>${C.taglines.footer_tagline}</p>`,
    `        <a href="tel:${PHONE_TEL}">${C.contact.phone}</a>`,
    `        <a href="mailto:${C.contact.email}">${C.contact.email}</a>`,
    '      </div>',
    '      <div>',
    '        <h3>Explore</h3>',
    '        <a href="about">About</a>',
    '        <a href="approach">Approach</a>',
    '        <a href="fees">Fees</a>',
    ...(showTraining ? [`        <a href="for-teams">${C.training.nav_label}</a>`] : []),
    '        <a href="faq">FAQ</a>',
    '        <a href="contact">Contact</a>',
    `        <a href="notice-of-privacy-practices">${NPP.TITLE}</a>`,
    '        <a href="privacy">Website privacy policy</a>',
    '      </div>',
    '      <div>',
    '        <h3>Licenses</h3>',
    licenseLinks,
    '      </div>',
    '    </div>',
    '    <div class="footer-bottom">',
    `      <div>© ${C.brand.copyright_year_start} ${C.identity.legal_entity}. All rights reserved.</div>`,
    '      <div>In a crisis? Call or text <a href="tel:988">988</a> (Suicide &amp; Crisis Lifeline).</div>',
    '    </div>',
    '  </div>',
    '</footer>',
  ].join('\n');
}

// Notice of Privacy Practices, from the same text as the client document.
// The document's acknowledgment and signature lines are not on the page.
function buildNotice() {
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const link = t => esc(t)
    .replace(NPP.PRIVACY_EMAIL, `<a href="mailto:${NPP.PRIVACY_EMAIL}">${NPP.PRIVACY_EMAIL}</a>`)
    .replace(C.contact.phone, `<a href="tel:${PHONE_TEL}">${C.contact.phone}</a>`)
    .replace('www.hhs.gov/ocr/privacy', '<a href="https://www.hhs.gov/ocr/privacy" rel="noopener">www.hhs.gov/ocr/privacy</a>');
  const out = [`      <p><strong>Effective date:</strong> ${esc(NPP.EFFECTIVE_DATE)}</p>`];
  let inList = false;
  for (const b of NPP.NOTICE) {
    if (inList && b.type !== 'bullet') { out.push('      </ul>'); inList = false; }
    if (b.type === 'bullet') {
      if (!inList) { out.push('      <ul>'); inList = true; }
      out.push(`        <li>${link(b.text)}</li>`);
    } else if (b.type === 'h2') out.push('', `      <h2>${esc(b.text)}</h2>`);
    else if (b.type === 'lead') out.push(`      <p><strong>${esc(b.text)}</strong></p>`);
    else out.push(`      <p>${link(b.text)}</p>`);
  }
  if (inList) out.push('      </ul>');
  return out.join('\n');
}

// Analytics --------------------------------------------------------------

// Cloudflare Web Analytics. Emits the beacon only when a token is set in
// practice_constants.json; otherwise it leaves a comment saying so, and the
// site ships with no analytics and no third-party requests at all.
//
// If you set a token here, do NOT also switch on Cloudflare's automatic
// injection in the dashboard: the page would load two beacons and every
// view would be counted twice.
//
// The beacon needs two Content-Security-Policy allowances, already present
// in website/_headers: static.cloudflareinsights.com in script-src (the
// script itself) and cloudflareinsights.com in connect-src (where it POSTs).
function buildAnalytics() {
  const token = (C.analytics && C.analytics.cloudflare_beacon_token) || '';
  if (!token) {
    return '<!-- No analytics configured. Set analytics.cloudflare_beacon_token in tools/practice_constants.json and rebuild. -->';
  }
  // Same form as the snippet Cloudflare's dashboard hands out (type="module").
  return `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${token}"}'></script>`;
}

// Marker-based replacement ------------------------------------------------

function replaceInline(html) {
  const pattern = /<!--@c:([a-z0-9_]+)-->([\s\S]*?)<!--\/@c-->/g;
  const unknown = new Set();
  const out = html.replace(pattern, (_m, key) => {
    if (!(key in INLINE)) {
      unknown.add(key);
      return `<!--@c:${key}-->??<!--/@c-->`;
    }
    return `<!--@c:${key}-->${INLINE[key]}<!--/@c-->`;
  });
  return { out, unknown: [...unknown] };
}

// HTML comments cannot appear inside attribute values. For constants that
// appear in attribute values (mailto:EMAIL, meta description prose, etc.)
// we do targeted, whole-string replacements. Patterns are distinctive
// enough that collisions with prose are unlikely.
function replaceAttributeValues(html) {
  const FEE_50 = C.fees.session_50min_price_usd;
  const rules = [
    // mailto: any form action or href using the practice email.
    // Matches both the current domain and the legacy simonparkertherapy.com
    // domain so any stale hardcoded href values get rewritten on rebuild.
    // privacy@ is the Notice of Privacy Practices' own address, so it is left alone.
    { from: /mailto:(?!privacy@)[A-Za-z0-9._%+-]+@(?:simonparker|simonparkertherapy)\.com/g, to: `mailto:${C.contact.email}` },
    // tel: links to the practice phone (contact page, footer). Matches only a
    // full +1 ten-digit number, so tel:988 is never touched.
    { from: /tel:\+1\d{10}/g, to: () => `tel:${PHONE_TEL}` },
    // JSON-LD "telephone" values, which carry the number in +1-NNN-NNN-NNNN form.
    { from: /"telephone":\s*"\+1-\d{3}-\d{3}-\d{4}"/g,
      to: () => `"telephone": "${PHONE_TEL.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '+1-$1-$2-$3')}"` },
    // JSON-LD opening hours on the home page, from contact.hours.
    { from: /("@type": "OpeningHoursSpecification",\s*"dayOfWeek": \[)[^\]]*?(\s*\],\s*"opens": )"[^"]*"(,\s*"closes": )"[^"]*"/g,
      to: (_m, a, b, c) => `${a}\n            "https://schema.org/${HOURS.day}"${b}"${HOURS.opens}"${c}"${HOURS.closes}"` },
    // Framework attributions can appear in <meta name="description">
    // (Attribution is Beck and Ellis, driven from practice_constants.json.
    //  "Trower, Jones, and Dryden" is NOT rewritten: it is the deliberate
    //  book citation for Cognitive Behavioural Counselling in Action, 3rd ed.)
    { from: /Beck\s+and\s+Ellis/g, to: C.frameworks.cbc.attribution },
    { from: /Weissman,\s*Markowitz,?\s*and\s*Klerman/g, to: C.frameworks.ipt.attribution },
    // ---- Session-fee drift prevention ----
    // Where the $nnn 50-min session fee appears outside content that supports
    // HTML comment markers (JSON-LD <script> bodies, og:description attribute
    // values, FAQPage answer-text strings), these targeted rules pull the
    // canonical value from practice_constants.json so a fee change in the
    // SSOT fully propagates on rebuild. Any new prose location that mentions
    // the fee should add a matching rule here.
    //
    // Replacement functions are used (rather than literal strings) so that
    // the dollar sign in "$185" is never mis-parsed by String.replace as a
    // backreference like "$1".
    //
    // 1) JSON-LD priceRange at the LocalBusiness/HealthAndBeautyBusiness root.
    { from: /"priceRange":\s*"\$\d+"/g, to: () => `"priceRange": "$${FEE_50}"` },
    // 2) JSON-LD Offer.price for paid services. The [1-9]\d+ pattern keeps
    //    this from rewriting the free 15-minute consultation, which carries
    //    "price": "0".
    { from: /"price":\s*"[1-9]\d+"/g, to: () => `"price": "${FEE_50}"` },
    // 3) og:description on fees.html: "...a flat $nnn session rate..."
    { from: /flat\s+\$\d+\s+session\s+rate/g, to: () => `flat $${FEE_50} session rate` },
    // 4) FAQPage answer-text on faq.html:
    //    "...A standard 50-minute individual session is $nnn..."
    { from: /(\d+-minute\s+individual\s+session\s+is\s+)\$\d+/g, to: (_m, prefix) => `${prefix}$${FEE_50}` },
  ];
  let out = html;
  for (const r of rules) out = out.replace(r.from, r.to);
  return out;
}

// FAQPage structured data ------------------------------------------------
//
// The FAQPage JSON-LD in faq.html repeats every answer, and a <script> body
// cannot hold the inline markers, so it used to be edited by hand and drifted
// from the visible answers whenever a constant changed. Now each JSON-LD
// answer is copied from the visible <details> answer with the same question:
// tags and markers stripped, entities decoded, whitespace collapsed. A
// question in one place but not the other fails the build.
function htmlToText(fragment) {
  return fragment
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&rsquo;/g, '\u2019').replace(/&lsquo;/g, '\u2018')
    .replace(/&ldquo;/g, '\u201C').replace(/&rdquo;/g, '\u201D').replace(/&mdash;/g, '\u2014')
    .replace(/&ndash;/g, '\u2013').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

function visibleFaqAnswers(html) {
  const out = new Map();
  const re = /<details[^>]*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g;
  let m;
  while ((m = re.exec(html))) out.set(htmlToText(m[1]), htmlToText(m[2]));
  return out;
}

function syncFaqJsonLd(html, filename) {
  if (!html.includes('"@type": "FAQPage"')) return html;
  const visible = visibleFaqAnswers(html);
  const seen = new Set();
  const out = html.replace(
    /("name": )("(?:[^"\\]|\\.)*")(,\s*"acceptedAnswer": \{\s*"@type": "Answer",\s*"text": )("(?:[^"\\]|\\.)*")/g,
    (_m, pre, nameJson, mid, _oldText) => {
      const q = JSON.parse(nameJson);
      seen.add(q);
      if (!visible.has(q)) {
        console.error(`  ✗ ${filename}: FAQPage question has no visible answer: ${q}`);
        process.exitCode = 1;
        return _m;
      }
      return `${pre}${nameJson}${mid}${JSON.stringify(visible.get(q))}`;
    });
  for (const q of visible.keys()) {
    if (!seen.has(q)) {
      console.error(`  ✗ ${filename}: visible question missing from FAQPage JSON-LD: ${q}`);
      process.exitCode = 1;
    }
  }
  return out;
}

function replaceBlock(html, name, content) {
  const pattern = new RegExp(
    `<!--@block:${name}-->[\\s\\S]*?<!--\\/@block:${name}-->`,
    'g',
  );
  if (!pattern.test(html)) return { out: html, touched: false };
  const replacement = `<!--@block:${name}-->\n${content}\n<!--/@block:${name}-->`;
  return { out: html.replace(pattern, replacement), touched: true };
}

// Main --------------------------------------------------------------------

function buildPage(filename) {
  const parked = filename === TRAINING_PAGE && !C.training.shown;
  const full = path.join(parked ? PARKED : WEB, filename);
  const showTraining = C.training.shown || parked;
  if (!fs.existsSync(full)) {
    console.error(`  ✗ ${filename}: not found at ${full} (training.shown is ${C.training.shown}; see parked/README.md)`);
    process.exitCode = 1;
    return;
  }
  const before = fs.readFileSync(full, 'utf8');

  // 1. inline replacements
  const { out: afterInline, unknown } = replaceInline(before);
  if (unknown.length) {
    console.error(`  ✗ ${filename}: unknown inline keys: ${unknown.join(', ')}`);
    process.exitCode = 1;
  }

  // 2. attribute-value replacements (for places HTML comments aren't allowed)
  // 2b. FAQPage JSON-LD answers copied from the visible answers
  const afterAttrs = syncFaqJsonLd(replaceAttributeValues(afterInline), filename);

  // 3. nav block
  const { out: afterNav, touched: navTouched } = replaceBlock(afterAttrs, 'nav', buildNav(filename, showTraining));

  // 4. footer block
  const { out: afterFooter, touched: footerTouched } = replaceBlock(afterNav, 'footer', buildFooter(showTraining));

  // 5. analytics block
  const { out: afterAnalytics, touched: analyticsTouched } = replaceBlock(afterFooter, 'analytics', buildAnalytics());

  // 6. Notice of Privacy Practices
  const { out: final } = replaceBlock(afterAnalytics, 'notice', buildNotice());

  if (final === before) {
    console.log(`  ✓ ${filename}  (unchanged)`);
  } else {
    fs.writeFileSync(full, final);
    const flags = [];
    if (navTouched) flags.push('nav');
    if (footerTouched) flags.push('footer');
    if (analyticsTouched) flags.push('analytics');
    console.log(`  ✓ ${filename}  (updated${flags.length ? `: ${flags.join(' + ')}` : ''})`);
  }
}

console.log(`Building website pages in ${WEB}`);
PAGES.forEach(buildPage);
console.log('Done.');
