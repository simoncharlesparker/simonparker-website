#!/usr/bin/env python3
"""Verify the restored Simon Parker Therapy files.

Checks:
- All expected files exist and are non-empty.
- HTML pages all reference styles.css, have no broken local links, and include
  the positioning/British-voice content markers.
- Images load and are the expected dimensions.
- All 5 docx compliance files validate and contain key required phrases.
- Voice guide has both v1 and v2 sections and the verbatim British paragraph.
- ICS file parses and contains the 5 expected events.
- Tracker opens and the 3 new rows (43, 44, 45) are present.
- Constants consistency: every value in practice_constants.json appears
  in the output files (website HTML, compliance docx, clinical forms docx)
  wherever it is supposed to. Any future JSON edit that fails to propagate
  through the build scripts will surface here as a failing check.
"""
from pathlib import Path
import re
import sys
import zipfile
import subprocess

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "website"
COMP = ROOT / "compliance"
CLIN = ROOT / "clinical_forms"
IMG = WEB / "images"
TOOLS = ROOT / "tools"

# Make practice_constants importable without needing tools/ on sys.path.
sys.path.insert(0, str(TOOLS))
import practice_constants as PC  # noqa: E402

# The training page has a switch, training.shown. While it is false the page is
# kept in parked/, which is not published. It stays in PAGES either way, so
# every check on it still runs, on the copy in whichever folder it lives in.
TRAINING_PAGE = "for-teams.html"
TRAINING_SHOWN = PC.C["training"]["shown"]
PARKED = ROOT / "parked"


def page_path(page):
    """Where a page lives on disk: website/, or parked/ for a page not published."""
    return (PARKED if page == TRAINING_PAGE and not TRAINING_SHOWN else WEB) / page


OK, WARN, FAIL = [], [], []

def ok(msg):  OK.append(msg);  print(f"  ✓ {msg}")
def warn(msg): WARN.append(msg); print(f"  ! {msg}")
def fail(msg): FAIL.append(msg); print(f"  ✗ {msg}")


def section(title):
    print(f"\n— {title} —")


# --- 1. File inventory ---
section("File inventory")
EXPECTED = [
    WEB / "index.html",
    WEB / "about.html",
    WEB / "approach.html",
    WEB / "fees.html",
    page_path(TRAINING_PAGE),
    WEB / "faq.html",
    WEB / "contact.html",
    WEB / "privacy.html",
    WEB / "notice-of-privacy-practices.html",
    WEB / "styles.css",
    WEB / "site.js",
    WEB / "README.md",
    WEB / "favicon.svg",
    WEB / "robots.txt",
    WEB / "sitemap.xml",
    WEB / "_headers",
    ROOT / "wrangler.jsonc",
    IMG / "simon-parker.jpg",
    IMG / "simon-parker-portrait.jpg",
    IMG / "simon-parker-thumb.jpg",
    IMG / "link-preview.jpg",
    IMG / "simon-parker-900.jpg",
    COMP / "Informed_Consent.docx",
    COMP / "Notice_of_Privacy_Practices.docx",
    COMP / "Good_Faith_Estimate.docx",
    COMP / "HIPAA_Security_Risk_Assessment.docx",
    COMP / "Incident_and_Breach_Response_Plan.docx",
    COMP / "Telehealth_Consent.docx",
    ROOT / "Practice_Voice_and_Bio.md",
    ROOT / "Security_Reminders.ics",
    ROOT / "Simon_Parker_Therapy_Practice_Tracker.xlsx",
]
for p in EXPECTED:
    if p.exists() and p.stat().st_size > 0:
        ok(f"{p.relative_to(ROOT)} ({p.stat().st_size:,} bytes)")
    else:
        fail(f"MISSING or empty: {p.relative_to(ROOT)}")

# --- 2. HTML content + link graph ---
section("Website content")
PAGES = ["index.html", "about.html", "approach.html", "fees.html", "for-teams.html", "faq.html", "contact.html", "privacy.html",
         "notice-of-privacy-practices.html"]
MUST_ALL = [
    ("styles.css",          "links stylesheet"),
    ("Simon Parker Therapy","practice name"),
    ("988",                 "988 crisis line"),
]
# Every page should also have a canonical link, favicon reference, and OG image tag.
MUST_HEAD = [
    ('rel="canonical"',          "canonical link"),
    ("favicon.svg",              "favicon reference"),
    ('property="og:image"',      "og:image meta tag"),
]
PAGE_SPECIFIC = {
    # Positioning from 24 Nov 2026: depression, anxiety, and trauma-related
    # problems as three equal areas. CBT and IPT are the two approaches named
    # (27 Dec 2026); section 8d-i below handles psychodynamic therapy.
    "index.html":    ["high-pressure roles", "trauma-related problems",
                      "credibility", "path-tile",
                      "Deciding whether to reach out",
                      "Who I work with",
                      PC.C["niche"]["approaches_sentence"],
                      "MSW, University of Southern California",
                      "ProfessionalService"],
    "about.html":    ["British therapist", "VA",
                      "Cognitive Behavioral Therapy (CBT)",
                      "simon-parker-portrait.jpg", "CW024575",
                      "\"@type\": \"Person\""],
    "approach.html": ["Beckian", "REBT", "Interpersonal Psychotherapy", "IPT",
                      "Cognitive Behavioral Therapy (CBT)",
                      "Trauma-related problems",
                      "Beck and Ellis", "Weissman", "Why I do this", "fifteen years",
                      "The REBT part"],
    # Insurance-only from 14 Dec 2026, with self-pay on request. The Good
    # Faith Estimate notice must stay prominent on the fees page
    # (No Surprises Act, 45 CFR 149.610), so its key lines are asserted.
    "fees.html":     ["$185", "Your right to a Good Faith Estimate",
                      "No Surprises Act", "at least $400 more",
                      "www.cms.gov/nosurprises", "1-800-985-3059",
                      "Self-pay is available on request.",
                      "What's included", "HSA and FSA"],
    "for-teams.html":["Thinking Clearly Under Pressure", "$3,500", "$6,500", "$9,500",
                      "Fire, EMS", "Hospitals", "Trading floors", "Law firms",
                      "Trower, Jones, and Dryden (3rd ed., Sage, 2015)", "not positive thinking",
                      "isn't therapy", "scoping call",
                      "simon-parker-portrait.jpg", "in person",
                      "fifteen years", "I'm British",
                      "by exception",
                      "First-cohort pricing"],
    "faq.html":      ["988", "Self-pay is available on request", "Beckian CBT", "IPT",
                      "FAQPage"],
    # No contact form since 14 Dec 2026 (Web3Forms had no BAA): email and
    # phone only, until a SimplePractice widget replaces it. See 8g below.
    "contact.html":  ["info@simonparker.com", "direct-contact",
                      'href="mailto:info@simonparker.com', 'href="tel:+1'],
    "privacy.html":  ["Privacy Policy", "HIPAA", "no contact form",
                      "info@simonparker.com"],
}
# The link graph is checked on one more page than PAGES: 404.html. It is
# deliberately standalone — not in build_website.js's PAGES list, and with
# root-absolute links throughout, because Cloudflare serves it in place of any
# missing path and relative links would resolve against that path. That also
# means no marker or content check below applies to it, so until now nothing
# verified its links at all. They are checked here.
LINK_CHECKED = PAGES + ["404.html"]

for page in PAGES:
    txt = page_path(page).read_text()
    for needle, label in MUST_ALL:
        if needle in txt: ok(f"{page}: has {label}")
        else:             fail(f"{page}: missing {label}")
    for needle, label in MUST_HEAD:
        if needle in txt: ok(f"{page}: has {label}")
        else:             fail(f"{page}: missing {label}")
    for needle in PAGE_SPECIFIC.get(page, []):
        if needle in txt: ok(f"{page}: contains '{needle}'")
        else:             fail(f"{page}: missing '{needle}'")

# --- 2b. Local link graph ---
#
# Internal page links are extensionless ("about", "/about") because that is
# what Cloudflare Pages serves; it 307-redirects the .html forms to them. So
# resolve a link the way Cloudflare does — try the path as given, then the same
# path with .html appended — rather than requiring the href to name a file on
# disk verbatim. Asset links (styles.css, favicon.svg, images/*.jpg) still
# resolve on the first attempt.
#
# Resolving both forms means a stale "fees.html" href would now resolve
# perfectly well, since fees.html really is a file. So the extension has to be
# ruled out separately, below, or this check would quietly stop noticing the
# exact regression it used to make impossible.
for page in LINK_CHECKED:
    txt = page_path(page).read_text(encoding="utf-8")
    hrefs = re.findall(r'href="([^"]+)"', txt) + re.findall(r'src="([^"]+)"', txt)
    # "styles.css?v=20261221": the query only makes browsers fetch a new
    # version instead of their week-old cached copy, so it is not part of the path.
    hrefs = [h.split("?")[0] for h in hrefs]
    internal = [h for h in hrefs
                if not h.startswith(("#", "mailto:", "tel:", "http"))]
    for h in internal:
        # Root-absolute links (404.html uses them throughout) are relative to
        # the site root, which is WEB. "/" and "" both mean the homepage.
        rel = h.lstrip("/")
        candidates = [WEB / rel, WEB / f"{rel}.html"] if rel else [WEB / "index.html"]
        # The parked page's own link to itself resolves in parked/.
        if page == TRAINING_PAGE and f"{rel}.html" == TRAINING_PAGE:
            candidates.append(page_path(TRAINING_PAGE))
        if not any(c.resolve().is_file() for c in candidates):
            fail(f"{page}: broken local link → {h}")
    # No internal link may name a page by its .html filename: Cloudflare
    # 307-redirects that form, so every such link costs the visitor a redirect
    # hop. Asset links keep their extensions and are not pages, so only the
    # nine page filenames are rejected.
    page_urls = {p[:-len(".html")] for p in PAGES}
    stale = sorted({h for h in internal
                    if h.endswith(".html") and h.lstrip("/")[:-len(".html")] in page_urls})
    if stale:
        fail(f"{page}: internal link(s) still carry .html, which Cloudflare "
             f"307-redirects → {', '.join(stale)}")
    else:
        ok(f"{page}: internal links are extensionless ({len(internal)} links resolve)")

# --- 3. Images ---
section("Images")
try:
    from PIL import Image
    for name, expect in [
        ("simon-parker.jpg", None),
        ("simon-parker-portrait.jpg", (720, 960)),
        ("simon-parker-thumb.jpg", (480, 480)),
    ]:
        im = Image.open(IMG / name)
        im.verify()
        im = Image.open(IMG / name)
        if expect and im.size != expect:
            fail(f"{name}: expected {expect}, got {im.size}")
        else:
            ok(f"{name} ({im.size[0]}x{im.size[1]})")
except Exception as e:
    fail(f"Image check failed: {e}")

# --- 4. DOCX validation + content markers ---
section("Compliance docs")
DOCX_MARKERS = {
    "Informed_Consent.docx":            ["Informed Consent", "CW024575", "988", "Beck and Ellis", "Weissman"],
    "Notice_of_Privacy_Practices.docx": ["Notice of Privacy Practices", "HIPAA", "HITECH"],
    "Good_Faith_Estimate.docx":         ["Good Faith Estimate", "No Surprises Act", "$185"],
    "HIPAA_Security_Risk_Assessment.docx": ["Security Risk Assessment", "FileVault", "SimplePractice", "BAA"],
    "Incident_and_Breach_Response_Plan.docx": ["Incident", "Breach", "60 calendar days", "tabletop"],
    # build_docs.js has generated six documents since commit dbc516f, but this
    # dict listed five. Telehealth Consent therefore sat outside every check
    # below, which is how it kept the old legal entity on its client signature
    # page through an entire rename without anything noticing.
    "Telehealth_Consent.docx": ["Telehealth Informed Consent", "SimplePractice",
                                "Business Associate Agreement", "988",
                                "emergency contact", "withdraw consent"],
}
def _docx_structure_problem(path):
    """Return a reason string if this is not a structurally sound .docx, else None.

    This replaces an earlier call out to
    /sessions/great-busy-edison/mnt/.skills/skills/docx/scripts/office/validate.py,
    a path inside a throwaway Claude session container that has never existed
    on this machine. The subprocess simply failed, "PASSED" was never in its
    (empty) stdout, and so every document was reported as not validating. The
    documents were fine the whole time; the check was not.

    A .docx is a zip holding an Open Packaging Convention part set. Checking
    that the archive opens, that the parts Word requires are present, that
    every XML part parses, and that no relationship points at a part the
    archive does not contain catches real corruption (a truncated write, a
    half-finished build, an image dropped from the zip) without depending on
    anything outside the standard library.
    """
    import xml.etree.ElementTree as ET
    from posixpath import normpath
    REQUIRED = ["[Content_Types].xml", "_rels/.rels", "word/document.xml"]
    try:
        with zipfile.ZipFile(path) as z:
            if z.testzip() is not None:
                return "archive has a corrupt member"
            names = set(z.namelist())
            missing = [part for part in REQUIRED if part not in names]
            if missing:
                return "missing required part(s): " + ", ".join(missing)
            for name in sorted(names):
                if not (name.endswith(".xml") or name.endswith(".rels")):
                    continue
                try:
                    root = ET.fromstring(z.read(name))
                except ET.ParseError as e:
                    return f"{name} is not well-formed XML: {e}"
                if not name.endswith(".rels"):
                    continue
                # A .rels part lives in the _rels/ folder beside the part it
                # describes, and its internal targets are relative to that
                # part's own folder. External targets (URLs, mailto:) and
                # bare anchors point outside the package, so skip those.
                base = name[: name.rfind("_rels/")]
                for rel in root:
                    if rel.get("TargetMode") == "External":
                        continue
                    target = rel.get("Target", "")
                    if not target or target.startswith("#"):
                        continue
                    if target.startswith("/"):
                        resolved = target.lstrip("/")
                    else:
                        resolved = normpath(base + target)
                    if resolved not in names:
                        return (f"{name}: relationship target is not in the "
                                f"archive: {target}")
    except FileNotFoundError:
        return "file does not exist"
    except zipfile.BadZipFile:
        return "not a valid zip archive"
    return None


for fname, needles in DOCX_MARKERS.items():
    f = COMP / fname
    # validate
    problem = _docx_structure_problem(f)
    if problem is None:
        ok(f"{fname} validates")
    else:
        fail(f"{fname} does NOT validate: {problem}")
    # content
    with zipfile.ZipFile(f) as z:
        body = z.read("word/document.xml").decode("utf-8", errors="ignore")
    for n in needles:
        if n in body: ok(f"{fname}: has '{n}'")
        else:         fail(f"{fname}: missing '{n}'")

# --- 5. Voice guide ---
section("Practice voice and bio")
voice = (ROOT / "Practice_Voice_and_Bio.md").read_text()
VOICE_CHECKS = [
    "v1 (original)",
    "v6 (current",
    "spilling our feelings",         # verbatim paragraph
    "wall of therapist-speak",       # verbatim paragraph
    "Beckian CBT",
    "Interpersonal Psychotherapy",
    "Weissman, Markowitz, and Klerman",
    "Beck and Ellis",
    "CW024575",
    "high-pressure roles",
    "trauma-related problems",
    "psychodynamic therapy",
]
for n in VOICE_CHECKS:
    if n in voice: ok(f"voice guide: has '{n}'")
    else:          fail(f"voice guide: missing '{n}'")

# --- 6. ICS ---
section("Security Reminders calendar")
ics = (ROOT / "Security_Reminders.ics").read_text()
ICS_CHECKS = [
    ("BEGIN:VCALENDAR", "calendar header"),
    ("END:VCALENDAR",   "calendar footer"),
    ("1Password",       "password manager event"),
    ("FileVault",       "FileVault event"),
    ("SimplePractice BAA", "BAA event"),
    ("tabletop",        "tabletop exercise event"),
    ("RRULE:FREQ=YEARLY", "annual review recurrence"),
]
for n, label in ICS_CHECKS:
    if n in ics: ok(f"ics: has {label}")
    else:        fail(f"ics: missing {label} ({n})")
count = ics.count("BEGIN:VEVENT")
if count >= 5: ok(f"ics: {count} VEVENT blocks")
else:          fail(f"ics: expected >=5 VEVENT blocks, got {count}")

# --- 7. Tracker ---
section("Practice tracker")
try:
    import openpyxl
    wb = openpyxl.load_workbook(ROOT / "Simon_Parker_Therapy_Practice_Tracker.xlsx", data_only=False)
    sheet_names = wb.sheetnames
    ok(f"tracker opens — sheets: {sheet_names}")
    # Find the main sheet (contains the items/rows)
    main = wb[sheet_names[0]] if "Dashboard" not in sheet_names else None
    # the rows we restored should be reachable; look across all sheets for key items
    found = {"Incident & Breach Response Plan": False, "SimplePractice": False, "dual-track": False}
    for s in wb.worksheets:
        for row in s.iter_rows(values_only=True):
            text = " | ".join(str(c) for c in row if c is not None)
            for k in list(found):
                if k.lower() in text.lower():
                    found[k] = True
    for k, v in found.items():
        if v: ok(f"tracker mentions '{k}'")
        else: warn(f"tracker does not mention '{k}' (may be in a Notes column, check manually)")
except Exception as e:
    fail(f"Tracker check failed: {e}")

# --- 8. Constants consistency ---
section("Constants consistency (practice_constants.json → outputs)")


def _docx_text(path: Path) -> str:
    """Return the *visible* text of a .docx — body + headers + footers.

    Word often splits a single reader-visible string across multiple
    ``<w:t>`` runs (for bolding, spacing, etc.), so a plain substring
    match on the raw XML can miss text that clearly appears to a reader.
    Here we pull just the text of each ``<w:t>`` run from the main
    document body AND every header / footer XML part (that's where the
    practice name, clinician, and NPI usually live), and join them with
    spaces. HTML entities are unescaped so searches for literal
    apostrophes, quotes, and ampersands work naturally.
    """
    import html as _html
    parts = []
    with zipfile.ZipFile(path) as z:
        for name in z.namelist():
            if not name.startswith("word/") or not name.endswith(".xml"):
                continue
            if not (
                name == "word/document.xml"
                or name.startswith("word/header")
                or name.startswith("word/footer")
            ):
                continue
            xml = z.read(name).decode("utf-8", errors="ignore")
            parts.extend(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", xml))
    return _html.unescape(" ".join(parts))


def _must_contain(haystack: str, needle: str, where: str):
    if needle in haystack:
        ok(f"{where}: contains '{needle}'")
    else:
        fail(f"{where}: MISSING '{needle}'")


def _must_not_contain(haystack: str, needle: str, where: str):
    if needle not in haystack:
        ok(f"{where}: no stale '{needle}'")
    else:
        fail(f"{where}: STALE value '{needle}' still present")


# 8a. practice_constants.py loaded and basic values exposed
try:
    _legal = PC.C["identity"]["legal_entity"]
    _npi = PC.C["registry"]["npi"]
    _phone = PC.C["contact"]["phone"]
    _email = PC.C["contact"]["email"]
    _city = PC.C["contact"]["office_city"]
    _voice = PC.VOICE_PARAGRAPH
    _cbc_attr = PC.C["frameworks"]["cbc"]["attribution"]
    _ipt_attr = PC.C["frameworks"]["ipt"]["attribution"]
    _fee50 = f"${PC.C['fees']['session_50min_price_usd']}"
    _lic_pa = next(l for l in PC.C["licenses"] if l["abbr"] == "PA")["number"]
    _lic_tx = next(l for l in PC.C["licenses"] if l["abbr"] == "TX")["number"]
    _lic_ca = next(l for l in PC.C["licenses"] if l["abbr"] == "CA")["number"]
    # Licences kept in the constants for the records but never shown on the
    # website (Texas, which lapses on 31 Dec 2026).
    _hidden_lics = [l for l in PC.C["licenses"] if l.get("show_on_website") is False]
    _insurance_status = PC.C["taglines"]["insurance_status"]
    # The same entry without its leading "Insurance: ", as build_website.js
    # renders it under an existing Insurance label (insurance_status_body).
    _insurance_body = re.sub(r"^Insurance:\s*", "", _insurance_status)
    _insurance_body = _insurance_body[:1].upper() + _insurance_body[1:]
    # The availability switch: the wording set the site should be showing,
    # and the other set, which should be nowhere on it.
    _a = PC.C["availability"]
    _avail = _a["open"] if _a["accepting_new_clients"] else _a["closed"]
    _avail_other = _a["closed"] if _a["accepting_new_clients"] else _a["open"]
    ok("practice_constants.py loaded cleanly")
except Exception as e:
    fail(f"practice_constants.py failed to load: {e}")
    # If constants won't load, skip the remaining consistency checks.
    _legal = None

if _legal is not None:
    # 8b. Website pages pick up the right values from the constants
    # Each row: (filename, [(value, label), ...])
    WEB_EXPECT = {
        "index.html":   [(_legal, "legal_entity"),
                         (_city, "office city"),
                         (_insurance_body, "insurance status"),
                         (_avail["status"], "availability status"),
                         (_avail["cta_button"], "availability CTA")],
        "about.html":   [(_lic_pa, "PA licence #"),
                         (_lic_ca, "CA licence #"),
                         (_npi, "NPI"),
                         (_cbc_attr, "CBC attribution"),
                         (_ipt_attr, "IPT attribution")],
        "approach.html":[(_cbc_attr, "CBC attribution"),
                         (_ipt_attr, "IPT attribution"),
                         (_insurance_body, "insurance status"),
                         (_avail["status"], "availability status")],
        "faq.html":     [(_lic_pa, "PA licence #"),
                         (_lic_ca, "CA licence #"),
                         (_insurance_body, "insurance status"),
                         (_avail["status"], "availability status")],
        "fees.html":    [(_fee50, "50-min fee"),
                         (_insurance_status, "insurance status"),
                         (_avail["status"], "availability status")],
        # No page asserts an opening date any more: commit 86f4468 retired
        # the "In-person in Pittsburgh from summer 2026" line sitewide, and
        # this check went on demanding it, which is why it failed for weeks.
        # The office city is still asserted, on both pages that state it:
        # index.html's JSON-LD postal address, and the contact page's
        # details list.
        "contact.html": [(_email, "email"),
                         (_phone, "phone"),
                         (_city, "office city"),
                         (_avail["contact_intro"], "availability intro"),
                         (_avail["status"], "availability status")],
    }
    # 8b-i. The availability switch (availability.accepting_new_clients).
    # The two wording sets must have the same keys, and no line from the set
    # that is switched off may be left anywhere on the site: that is how a
    # "Book a free 15-minute call" button would survive a switch to closed.
    # Lines under four words ("Get in touch", which is also the nav label)
    # are too generic to search for; the positive checks above cover them.
    if sorted(_a["open"]) != sorted(_a["closed"]):
        fail("practice_constants.json: availability.open and .closed have different keys")
    else:
        ok("availability: open and closed wording sets have the same keys")
    for page in LINK_CHECKED:
        txt = page_path(page).read_text(encoding="utf-8")
        for key, other in _avail_other.items():
            if (other != _avail[key] and other not in _avail.values()
                    and len(other.split()) >= 4 and other in txt):
                fail(f"website/{page}: shows '{other}' (availability.{key}), but "
                     f"accepting_new_clients is {_a['accepting_new_clients']} — rebuild")
    ok("availability: no wording from the switched-off set on any page")

    # 8b-ii. The FAQPage JSON-LD answers must match the visible answers
    # (build_website.js copies them across on every build).
    import html as _html
    import json as _json_faq
    _faq = (WEB / "faq.html").read_text(encoding="utf-8")
    def _txt(fragment):
        fragment = re.sub(r"<!--[\s\S]*?-->", "", fragment)
        fragment = re.sub(r"<[^>]+>", "", fragment)
        return re.sub(r"\s+", " ", _html.unescape(fragment)).strip()
    _visible = {_txt(q): _txt(a) for q, a in re.findall(
        r"<details[^>]*>\s*<summary>([\s\S]*?)</summary>([\s\S]*?)</details>", _faq)}
    _ld = _json_faq.loads(re.search(r'<script type="application/ld\+json">([\s\S]*?)</script>', _faq).group(1))
    _faqpage = next(n for n in _ld["@graph"] if n["@type"] == "FAQPage")
    _structured = {q["name"]: q["acceptedAnswer"]["text"] for q in _faqpage["mainEntity"]}
    if _structured == _visible:
        ok(f"faq.html: FAQPage JSON-LD matches the {len(_visible)} visible answers")
    else:
        for q in sorted(set(_structured) | set(_visible)):
            if _structured.get(q) != _visible.get(q):
                fail(f"faq.html: FAQPage JSON-LD and visible answer differ for '{q}' — rebuild")

    for page, items in WEB_EXPECT.items():
        txt = page_path(page).read_text(encoding="utf-8")
        for needle, label in items:
            _must_contain(txt, needle, f"website/{page} [{label}]")

    # 8c. Every website page should have the shared footer values, including
    # the practice phone and email from the constants.
    for page in PAGES:
        txt = page_path(page).read_text(encoding="utf-8")
        _must_contain(txt, _legal, f"website/{page} [footer legal_entity]")
        _must_contain(txt, _lic_pa, f"website/{page} [footer PA #]")
        _must_contain(txt, _lic_ca, f"website/{page} [footer CA #]")
        _must_contain(txt, _phone, f"website/{page} [footer phone]")
        _must_contain(txt, _email, f"website/{page} [footer email]")

    # 8c-i. A licence marked show_on_website: false must not reach any public
    # page, by number or by state name. 404.html is included: it is public too.
    for page in LINK_CHECKED:
        txt = page_path(page).read_text(encoding="utf-8")
        for lic in _hidden_lics:
            for needle in (lic["number"], lic["state"]):
                _must_not_contain(txt, needle, f"website/{page} [hidden {lic['abbr']} licence]")

    # 8c-ii. Positioning guards, on every public page. The practice is not
    # presented as trauma-led, trauma-specialist or out-of-network-only, and
    # public copy carries no clinical year counts: the old "a decade" and "ten
    # years" claims were wrong (MSW 2017; federal service since 2021).
    for page in LINK_CHECKED:
        txt = page_path(page).read_text(encoding="utf-8")
        # Panels still in progress are never named on the site (and one has
        # already said it is closed), so no insurer names either.
        for needle in ("Highmark", "Aetna", "UPMC",
                       "Trauma &amp; PTSD", "specializing in trauma",
                       "specializing in complex trauma", "specialist in trauma",
                       "clinical specialist", "ten years", "Ten years",
                       "a decade", "A decade", "For a decade",
                       "six years at the VA", "out-of-network provider",
                       # Retired 24 Nov 2026: the exposure-therapy FAQ's
                       # dropout figure and training claim, and the sliding
                       # scale's named groups.
                       "dropout", "trained in exposure", "active-duty"):
            _must_not_contain(txt, needle, f"website/{page} [retired positioning]")

    # 8c-ii-b. Insurance-only from 14 Dec 2026, with self-pay on request: the
    # out-of-network, superbill, private-pay and sliding-scale wording and the
    # out-of-network cost estimator are retired from every public page.
    for page in LINK_CHECKED:
        txt = page_path(page).read_text(encoding="utf-8")
        for needle in ("out-of-network", "Out-of-network", "out of network",
                       "superbill", "Superbill", "Sliding scale", "sliding scale",
                       "reduced-fee", "Private pay", "private pay", "paying privately",
                       "Paying privately", "estimator"):
            _must_not_contain(txt, needle, f"website/{page} [retired insurance wording]")

    # 8c-ii-c. Phone hours. The only hours on the site are contact.hours
    # (Friday, 9am-5pm ET): on the Contact page and in the home page's
    # structured data. Any other clock time, weekday range or list, or
    # opening-hours markup on a public page fails.
    _h = PC.C["contact"]["hours"]
    def _clock(t):
        hh, mm = map(int, t.split(":"))
        return f"{hh % 12 or 12}{f':{mm:02d}' if mm else ''}{'am' if hh < 12 else 'pm'}"
    _hours = f"{_h['day']}, {_clock(_h['opens'])}\u2013{_clock(_h['closes'])} ET"
    _day = r"(?:Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat|Sun)(?:day|sday|nesday|rsday|urday)?s?"
    _other_hours = re.compile(
        rf"\b\d{{1,2}}(?::\d\d)?\s*(?:am|pm|a\.m\.?|p\.m\.?)(?![a-z])"       # any clock time
        rf"|\b\d{{1,2}}:\d\d\b"                                             # 24-hour times
        rf"|\b{_day}\s*(?:[-\u2013\u2014,/&]|to|through|thru|and|or)\s*{_day}\b"  # Mon-Thu, Mon and Wed
        rf"|\bweek(?:day|end)s?\b", re.I)
    def _spec_problems(node, path=""):
        out = []
        if isinstance(node, dict):
            for k, v in node.items():
                if k in ("openingHoursSpecification", "hoursAvailable", "specialOpeningHoursSpecification"):
                    for spec in (v if isinstance(v, list) else [v]):
                        days = spec.get("dayOfWeek") or []
                        days = [d.rsplit("/", 1)[-1] for d in (days if isinstance(days, list) else [days])]
                        got = (days, spec.get("opens"), spec.get("closes"))
                        if got != ([_h["day"]], _h["opens"], _h["closes"]):
                            out.append(f"{k}: {got}")
                elif k == "openingHours":
                    if v not in ("Fr 09:00-17:00", ["Fr 09:00-17:00"]):
                        out.append(f"{k}: {v}")
                else:
                    out += _spec_problems(v)
        elif isinstance(node, list):
            for v in node:
                out += _spec_problems(v)
        return out
    import html as _html
    import json as _json_hours
    _bad_hours = []
    # The home page's opening line says "a lovely weekend", which is not about
    # hours. Only that exact phrase, on that page, is ignored.
    _not_hours = {"index.html": "everything from a lovely weekend to the roof coming off"}
    for page in LINK_CHECKED:
        raw = page_path(page).read_text(encoding="utf-8")
        for block in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', raw):
            _bad_hours += [f"website/{page} structured data, {x}" for x in _spec_problems(_json_hours.loads(block))]
            # Prose inside the structured data (descriptions, FAQ answers).
            _bad_hours += [f"website/{page} structured data: '{m.group(0)}'" for m in _other_hours.finditer(
                re.sub(r'"(?:opens|closes|openingHours)":\s*"[^"]*"', "", block).replace(_hours, ""))]
        body = re.sub(r"<!--[\s\S]*?-->|<(script|style)[\s\S]*?</\1>", "", raw)
        # With tags (so attributes such as meta descriptions count), then without.
        for txt in {_html.unescape(body), _html.unescape(re.sub(r"<[^>]+>", " ", body))}:
            _bad_hours += [f"website/{page}: '{m.group(0)}'" for m in _other_hours.finditer(
                txt.replace(_hours, "").replace(_not_hours.get(page, _hours), ""))]
    for b in sorted(set(_bad_hours)):
        fail(f"hours other than {_hours} on {b}")
    if not _bad_hours:
        ok(f"website: no hours other than {_hours} on any page or in structured data")
    _contact = re.sub(r"<!--[\s\S]*?-->", "", (WEB / "contact.html").read_text(encoding="utf-8"))
    _must_contain(_contact, f'Hours</span><span class="value">{_hours}<', "website/contact.html [hours]")
    _must_contain(_contact, _h["outside_hours_note"], "website/contact.html [outside hours]")
    _must_contain((WEB / "index.html").read_text(encoding="utf-8"), f'"https://schema.org/{_h["day"]}"',
                  "website/index.html [opening hours]")

    # 8c-iii. The VA is named exactly once on the public site, in the About
    # bio, as one biographical detail (5 CFR 2635.702(b)). Not in titles,
    # descriptions, taglines, the credentials strip or structured data.
    _va_hits = {page: len(re.findall(r"\bVA\b|Veterans Affairs",
                                     page_path(page).read_text(encoding="utf-8")))
                for page in LINK_CHECKED}
    _va_hits = {k: v for k, v in _va_hits.items() if v}
    if _va_hits == {"about.html": 1}:
        ok("website: the VA is named once, in the About bio")
    else:
        fail(f"website: the VA must be named exactly once, in about.html; found {_va_hits}")

    # 8d. Compliance .docx files pick up the constants.
    # 8d-i. Approaches named on the site (decided 27 Dec 2026). The switch is
    # frameworks.psychodynamic.offered: while it is false no public page may
    # mention psychodynamic therapy, and when it is true the pages that list
    # the approaches must. "Cognitive Behavioural Counselling" is not a name
    # people in the US know, so it may appear only inside the book title.
    _psy_offered = PC.C["frameworks"]["psychodynamic"]["offered"]
    for page in PAGES + ["404.html"]:
        _page_src = page_path(page).read_text(encoding="utf-8")
        if not _psy_offered:
            _must_not_contain(_page_src.lower(), "psychodynamic", f"website/{page} [not offered for now]")
        elif page in ("index.html", "about.html", "approach.html", "faq.html"):
            _must_contain(_page_src.lower(), "psychodynamic", f"website/{page} [offered]")
        _must_not_contain(_page_src.replace("Cognitive Behavioural Counselling in Action", ""),
                          "Cognitive Behavioural Counselling", f"website/{page} [say CBT]")

    # Expectations are tuned to what each document actually contains
    # today (so every constant that the build scripts render IS tested).
    # Items listed under SHOULD are content gaps — flagged as warnings
    # rather than failures so Simon sees them as a to-do list.
    _privacy_email = f"privacy@{PC.C['contact']['website']}"
    COMP_MUST = {
        "Informed_Consent.docx": [
            (_legal, "legal_entity"),
            (_npi, "NPI"),
            (_lic_pa, "PA licence #"),
            (_lic_ca, "CA licence #"),
            (_cbc_attr, "CBC attribution"),
            (_ipt_attr, "IPT attribution"),
        ],
        "Notice_of_Privacy_Practices.docx": [
            (_legal, "legal_entity"),
            (_phone, "phone"),
            (_privacy_email, "privacy@ email"),
        ],
        "Good_Faith_Estimate.docx": [
            (_legal, "legal_entity"),
            (_fee50, "50-min fee"),
        ],
        "HIPAA_Security_Risk_Assessment.docx": [
            (_legal, "legal_entity"),
        ],
        "Telehealth_Consent.docx": [
            (_legal, "legal_entity"),
            (_npi, "NPI"),
            (_lic_pa, "PA licence #"),
            (_lic_ca, "CA licence #"),
            (_fee50, "50-min fee"),
        ],
        "Incident_and_Breach_Response_Plan.docx": [
            (_legal, "legal_entity"),
            (_phone, "phone"),
            (_privacy_email, "privacy@ email"),
        ],
    }
    # Content gaps — nice to have, not strictly required by the build.
    # These surface as warnings so they remain visible without failing CI.
    COMP_SHOULD = {
        "Good_Faith_Estimate.docx": [
            (_npi, "NPI (No Surprises Act requires provider identifier)"),
        ],
        "Informed_Consent.docx": [
            (_phone, "phone"),
            (_email, "contact email"),
        ],
    }
    for fname, items in COMP_MUST.items():
        f = COMP / fname
        if not f.exists():
            fail(f"compliance/{fname} missing")
            continue
        body = _docx_text(f)
        for needle, label in items:
            _must_contain(body, needle, f"compliance/{fname} [{label}]")
        for needle, label in COMP_SHOULD.get(fname, []):
            if needle in body:
                ok(f"compliance/{fname} [{label}]: contains '{needle}'")
            else:
                warn(f"compliance/{fname} [{label}]: missing '{needle}' — consider adding")

    # 8e. Clinical forms pick up the constants.
    # All 9 forms share the practice header (legal_entity + clinician + NPI).
    # The Superbill additionally renders the practice info block with all
    # three licence numbers and the contact line.
    CLIN_ALL = [
        "Intake_Questionnaire.docx",
        "Release_of_Information.docx",
        "Progress_Note_Template.docx",
        "Treatment_Plan_Template.docx",
        "Superbill_Template.docx",
        "PHQ-9.docx",
        "GAD-7.docx",
        "PCL-5.docx",
        "Disclosure_Log.docx",
    ]
    CLIN_WITH_LICENCES = {"Superbill_Template.docx"}
    CLIN_WITH_CONTACT = {"Superbill_Template.docx", "Release_of_Information.docx"}
    for fname in CLIN_ALL:
        f = CLIN / fname
        if not f.exists():
            fail(f"clinical_forms/{fname} missing")
            continue
        body = _docx_text(f)
        _must_contain(body, _legal, f"clinical_forms/{fname} [legal_entity]")
        _must_contain(body, _npi, f"clinical_forms/{fname} [NPI]")
        if fname in CLIN_WITH_LICENCES:
            for num, abbr in ((_lic_pa, "PA"), (_lic_ca, "CA")):
                _must_contain(body, num, f"clinical_forms/{fname} [{abbr} licence #]")
        if fname in CLIN_WITH_CONTACT:
            _must_contain(body, _email, f"clinical_forms/{fname} [email]")

    # 8e-ii. Decisions of 14 Dec 2026 in the generated documents (Master
    # Tracker row 46). Every document comes from build_docs.js or
    # build_clinical_forms.js; Informed_Consent.tracked.docx is an old,
    # hand-made draft that no builder writes, so it is not checked here.
    _generated = [COMP / f for f in COMP_MUST] + [CLIN / f for f in CLIN_ALL]
    _bodies = {f: _docx_text(f) for f in _generated if f.exists()}
    _rel = lambda f: f.relative_to(ROOT)
    # (a) No Texas licence on any document (no Texas clients; lapses 31 Dec 2026).
    for f, body in _bodies.items():
        for lic in [l for l in PC.C["licenses"] if l.get("show_on_documents") is False]:
            _must_not_contain(body, lic["number"], f"{_rel(f)} [hidden {lic['abbr']} licence #]")
            _must_not_contain(body, lic["state"], f"{_rel(f)} [hidden {lic['abbr']} licence state]")
    # (b) Telehealth-only, and the do-not-visit address (office sublease
    # addendum): required in the intake and consent materials. The address
    # comes from the gitignored private constants file.
    _addr = (PC.PRIVATE or {}).get("business_address")
    if not _addr:
        fail("tools/practice_constants.private.json is missing business_address "
             "(needed to check the do-not-visit wording)")
    for name in ("Informed_Consent.docx", "Telehealth_Consent.docx", "Intake_Questionnaire.docx"):
        f = (COMP if (COMP / name) in _bodies else CLIN) / name
        body = _bodies.get(f, "")
        _must_contain(body, "telehealth only", f"{_rel(f)} [telehealth-only]")
        _must_contain(body, "does not offer in-person sessions", f"{_rel(f)} [no in-person]")
        if _addr:
            _must_contain(body, f"Please do not come to the Practice's business address ({_addr})",
                          f"{_rel(f)} [do-not-visit address]")
    # (c) Insurance-only wording; the out-of-network-only wording is retired.
    for f, body in _bodies.items():
        for needle in ("out-of-network provider", "does not bill insurance directly",
                       "do not bill insurance directly", "out-of-network for insurance",
                       "out-of-network superbills", "out-of-network psychotherapy",
                       "particular experience with veterans", "in-person at",
                       "POS 11", "Office (in-person)"):
            _must_not_contain(body, needle, f"{_rel(f)} [retired wording]")
    for name in ("Informed_Consent.docx", "Telehealth_Consent.docx", "Intake_Questionnaire.docx"):
        f = (COMP if (COMP / name) in _bodies else CLIN) / name
        _must_contain(_bodies.get(f, ""), "bills your plan directly", f"{_rel(f)} [insurance-only]")
        _must_contain(_bodies.get(f, ""), "Self-pay is available on request", f"{_rel(f)} [self-pay on request]")
    # (d) Psychodynamic therapy in the documents that list the frameworks:
    # present while it is offered, absent while it is not.
    _psy_check = _must_contain if PC.C["frameworks"]["psychodynamic"]["offered"] else _must_not_contain
    for f in (COMP / "Informed_Consent.docx", CLIN / "Treatment_Plan_Template.docx",
              CLIN / "Progress_Note_Template.docx"):
        _psy_check(_bodies.get(f, "").lower(), "psychodynamic", f"{_rel(f)} [psychodynamic]")

    # (e) Good Faith Estimate fees come only from practice_constants.json:
    # the 50-minute session's code at the session fee, the others at their
    # fees.cpt_fees_usd fee, no family-therapy codes, no hard-coded figures.
    # Each fee is checked in its own code's row, because three codes share a
    # fee. Codes with no fee set are a to-do for Simon, so they show as a
    # warning rather than a failure.
    _gfe = _bodies.get(COMP / "Good_Faith_Estimate.docx", "")
    _fees = PC.C["fees"]
    _must_contain(_gfe, PC.C["cpt_codes"][_fees["session_50min_cpt"]], "compliance/Good_Faith_Estimate.docx [session CPT]")
    for needle in ("$140", "$180") + tuple(PC.C["cpt_codes"][k] for k in _fees["gfe_excluded_cpt"]):
        _must_not_contain(_gfe, needle, "compliance/Good_Faith_Estimate.docx [retired fee row]")
    _gfe_fees = {_fees["session_50min_cpt"]: _fees["session_50min_price_usd"], **_fees["cpt_fees_usd"]}
    for k, fee in _gfe_fees.items():
        code = PC.C["cpt_codes"].get(k)
        if code is None:
            fail(f"practice_constants.json: fees.cpt_fees_usd key '{k}' is not in cpt_codes")
            continue
        _row = re.search(rf"{code}\b.*?\$\d+", _gfe)
        _must_contain(_row.group(0) if _row else "", code, f"compliance/Good_Faith_Estimate.docx [{k} code]")
        _must_contain((_row.group(0) if _row else "") + " ", f"${fee} ", f"compliance/Good_Faith_Estimate.docx [{code} fee]")
    _unpriced = [f"{v} ({k})" for k, v in PC.C["cpt_codes"].items()
                 if k not in _fees["gfe_excluded_cpt"] and k not in _gfe_fees]
    if _unpriced:
        warn("Good_Faith_Estimate: no fee set, so not listed: " + ", ".join(_unpriced))

    # 8e-iii. The first session (intake, 90791) is fees.intake_minutes long
    # (60, decided 15 Dec 2026); later sessions are 50 minutes. Positive checks
    # where the length is stated, then a sweep of every page and document for
    # any sentence that gives the first session or intake another length. A
    # sentence may give both lengths (first session 60, later ones 50), but
    # not leave out the first session's, or blur it into a range ("50-60").
    _intake = PC.C["fees"]["intake_minutes"]
    def _page_lines(page):
        t = page_path(page).read_text(encoding="utf-8")
        t = re.sub(r"<!--[\s\S]*?-->|<(script|style)[\s\S]*?</\1>", "", t)
        t = re.sub(r"</?(?:p|div|li|ul|h[1-6]|section|summary|details|title)\b[^>]*>", "\n", t)
        return [_html.unescape(re.sub(r"<[^>]+>", "", l)).strip() for l in t.split("\n")]
    def _doc_lines(path):
        with zipfile.ZipFile(path) as z:
            x = z.read("word/document.xml").decode("utf-8")
        return [_html.unescape("".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", q)))
                for q in re.findall(r"<w:p[ >].*?</w:p>", x, re.S)]
    _approach = "\n".join(_page_lines("approach.html"))
    for needle in (f"The first session is {_intake} minutes.", f"(first session: {_intake} minutes)",
                   f"We'll spend {_intake} minutes getting oriented."):
        _must_contain(_approach, needle, "website/approach.html [first session length]")
    _must_contain(_bodies.get(COMP / "Informed_Consent.docx", ""), f"The first session is {_intake} minutes.",
                  "compliance/Informed_Consent.docx [first session length]")
    _must_contain(_bodies.get(CLIN / "Superbill_Template.docx", ""), f"no medical services ({_intake} min)",
                  "clinical_forms/Superbill_Template.docx [90791 length]")
    # Self-pay is quoted at the 50-minute rate in the client paperwork, so each
    # document also says where the first session's fee is. That fee stays off
    # the website: the Good Faith Estimate gives it.
    for f in (COMP / "Informed_Consent.docx", COMP / "Telehealth_Consent.docx",
              CLIN / "Intake_Questionnaire.docx"):
        _must_contain(_bodies.get(f, ""), f"The first session is {_intake} minutes; its fee is shown on your "
                      "Good Faith Estimate.", f"{_rel(f)} [first session fee pointer]")
    for page in LINK_CHECKED:
        txt = page_path(page).read_text(encoding="utf-8")
        for fee in sorted({f"${v}" for v in PC.C["fees"]["cpt_fees_usd"].values()}):
            _must_not_contain(txt, fee, f"website/{page} [GFE-only fee]")
    # Risk assessment: enquiries come by phone or email. The website contact
    # form went on 14 Dec 2026.
    _sra = COMP / "HIPAA_Security_Risk_Assessment.docx"
    _must_not_contain(_bodies.get(_sra, ""), "website contact form", f"{_rel(_sra)} [intake route]")
    for needle in (_phone, _email):
        _must_contain(_bodies.get(_sra, ""), needle, f"{_rel(_sra)} [intake route]")
    _must_not_contain(_bodies.get(_sra, ""), "in-person practice", f"{_rel(_sra)} [scope]")
    _must_contain(_bodies.get(_sra, ""), "telehealth practice (adults, PA and CA)", f"{_rel(_sra)} [scope]")
    # Its open items live in the gitignored private file. They must be in the
    # built document, and no private value may be in the public source files.
    # Messages here say which item, not what it says.
    _items = (PC.PRIVATE or {}).get("risk_assessment_open_items") or []
    if not _items:
        fail("tools/practice_constants.private.json is missing risk_assessment_open_items")
    for n, item in enumerate(_items, 1):
        if item in _bodies.get(_sra, ""):
            ok(f"{_rel(_sra)}: shows private open item {n}")
        else:
            fail(f"{_rel(_sra)}: private open item {n} is missing — rebuild")
    _public = [f for d in (WEB, TOOLS, PARKED) for f in d.glob("*")
               if f.suffix in (".html", ".js", ".json", ".py", ".css", ".md")
               and f.name != "practice_constants.private.json"]
    _leaks = [str(_rel(f)) for f in _public
              for v in _items + ([_addr] if _addr else [])
              if v in f.read_text(encoding="utf-8")]
    if _leaks:
        fail(f"private text is in public source files: {', '.join(sorted(set(_leaks)))}")
    else:
        ok("public source files: no private address or open-item text")
    # Every file git tracks, or would add if asked, for the two leak checks below.
    _git = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                          cwd=ROOT, capture_output=True)
    _names = sorted({n for n in _git.stdout.decode("utf-8").split("\0") if n})
    _git_text = {n: (ROOT / n).read_bytes().decode("utf-8", "ignore") for n in _names if (ROOT / n).is_file()}
    if _git.returncode or not _names:
        fail("could not list the tracked files, so the private-text leak checks did not run")
    # The tax ID (EIN) is on the Good Faith Estimate and nowhere public. It is
    # read from the private file; no message here prints it. Every file git
    # tracks, or would add, is searched, with and without punctuation.
    _tax = (PC.PRIVATE or {}).get("tax_id")
    _tax_digits = re.sub(r"\D", "", str(_tax or ""))
    if len(_tax_digits) != 9:
        fail("tools/practice_constants.private.json: tax_id is missing or not nine digits")
    else:
        if f"Tax ID (EIN): {_tax}" in _gfe:
            ok("compliance/Good_Faith_Estimate.docx: shows the private tax ID")
        else:
            fail("compliance/Good_Faith_Estimate.docx: the private tax ID is missing \u2014 rebuild")
        _tax_re = re.compile((r"(?<!\d)" + _tax_digits[:2] + r"[-\s\u2010-\u2013]?"
                              + _tax_digits[2:] + r"(?!\d)"))
        _tax_leaks = [n for n in _names if _tax_re.search(n) or _tax_re.search(_git_text.get(n, ""))]
        if _tax_leaks:
            fail(f"the private tax ID is in public files: {', '.join(_tax_leaks)}")
        else:
            ok(f"tracked files: none of {len(_names)} contains the private tax ID")
    # The duty-to-protect steps are private: no run of eight words from that
    # document may be in a public file. Case, punctuation and line breaks are
    # ignored. Messages never quote it.
    _steps = COMP / "Duty to protect working steps.docx"
    def _runs(text, n=8):
        w = re.findall(r"[a-z0-9]+", re.sub(r"['\u2018\u2019]", "", text.lower()))
        return {" ".join(w[i:i + n]) for i in range(len(w) - n + 1)}
    if not _steps.exists():
        warn("compliance/: the private duty-to-protect steps are missing, so their leak check did not run")
    else:
        _private_runs = set().union(*(_runs(l) for l in _doc_lines(_steps)))
        _step_leaks = [n for n, txt in _git_text.items() if _runs(txt) & _private_runs]
        if len(_private_runs) < 500:
            fail("the private duty-to-protect steps could not be read, so their leak check did not run")
        elif _step_leaks:
            fail(f"text from the private duty-to-protect steps is in public files: {', '.join(_step_leaks)}")
        else:
            ok("tracked files: none shares a run of eight words with the private duty-to-protect steps")
    # The consent's exception for harm, the note's blank headings for recording
    # a threat, and the log behind an accounting of disclosures (22 Dec 2026).
    _ic = _bodies.get(COMP / "Informed_Consent.docx", "")
    for needle in ("you make a serious threat to harm another person or an identifiable group of people",
                   "I may contact the police, the person at risk, or others who can help keep people safe",
                   "I will tell you first if it is safe to do so."):
        _must_contain(_ic, needle, "compliance/Informed_Consent.docx [serious threat]")
    _must_not_contain(_ic, "Imminent risk of serious harm", "compliance/Informed_Consent.docx [serious threat]")
    # The other documents and the FAQ give the same limits, and the Notice says
    # what 45 CFR 164.520 needs for 164.512(a) and (j), 164.522 and 164.528.
    _limits = {
        COMP / "Notice_of_Privacy_Practices.docx": (
            "THIS NOTICE DESCRIBES HOW MEDICAL INFORMATION ABOUT YOU MAY BE USED AND DISCLOSED AND HOW YOU CAN "
            "GET ACCESS TO THIS INFORMATION. PLEASE REVIEW IT CAREFULLY.",
            "a warning or police report that state law requires",
            "a serious and imminent threat to your health or safety, or to another person or the public",
            "including the person at risk and the police",
            "about a service you have paid for in full yourself",
            "in the six years before your request",
            "The first list in any 12 months is free."),
        COMP / "Telehealth_Consent.docx": (
            "serious risk of harm to you or someone else, serious threats to harm others",
            "local emergency services, the police, or a person at risk"),
        CLIN / "Intake_Questionnaire.docx": (
            "worried about your safety or someone else's",
            "Nothing here is reported to anyone outside the practice except as described in the Informed Consent",
            "Have you ever had thoughts of suicide or self-harm?",
            "Have you ever had thoughts of seriously harming someone else?",
            "or if you have ever acted on thoughts like these",
            "What you write here stays confidential except as described in the Informed Consent",
            "I may not read this form before we meet. If you need help now, call or text 988, "
            "or call 911 if anyone is in immediate danger.",
            "If any of the items in section K apply"),
    }
    for f, needles in _limits.items():
        for needle in needles:
            _must_contain(_bodies.get(f, ""), needle, f"{_rel(f)} [limits of confidentiality]")
    # The website posts the same Notice (45 CFR 164.520(c)(3)(i)), word for
    # word and in the same order; only the acknowledgment and signature differ.
    _npp_page = (WEB / "notice-of-privacy-practices.html").read_text(encoding="utf-8")
    _npp_web = re.search(r"<!--@block:notice-->(.*?)<!--/@block:notice-->", _npp_page, re.S)
    _npp_web = [_html.unescape(re.sub(r"<[^>]+>", "", m)).strip() for m in
                re.findall(r"<(?:p|li|h2)>.*?</(?:p|li|h2)>", _npp_web.group(1) if _npp_web else "", re.S)]
    _npp_doc = [l.strip() for l in _doc_lines(COMP / "Notice_of_Privacy_Practices.docx") if l.strip()][1:]
    _npp_doc = _npp_doc[:_npp_doc.index("Acknowledgment of receipt")] if "Acknowledgment of receipt" in _npp_doc else []
    if _npp_doc and _npp_doc == _npp_web:
        ok(f"website/notice-of-privacy-practices.html: matches the client document ({len(_npp_web)} paragraphs)")
    else:
        fail("website/notice-of-privacy-practices.html: does not match compliance/Notice_of_Privacy_Practices.docx \u2014 rebuild both")
    for page in PAGES:
        _must_contain(re.sub(r"\s+", " ", page_path(page).read_text(encoding="utf-8")),
                      '<a href="notice-of-privacy-practices">Notice of Privacy Practices</a>',
                      f"website/{page} [link to the Notice]")
    _must_not_contain(_bodies.get(COMP / "Notice_of_Privacy_Practices.docx", ""), "available in the office",
                      "compliance/Notice_of_Privacy_Practices.docx [no office visits]")
    for f, body in _bodies.items():
        _must_not_contain(body.lower(), "imminent risk", f"{_rel(f)} [old harm wording]")
    _faq = (WEB / "faq.html").read_text(encoding="utf-8")
    _must_not_contain(_faq.lower(), "imminent risk", "website/faq.html [old harm wording]")
    _must_contain(_faq, "a serious threat to harm someone", "website/faq.html [limits of confidentiality]")
    _pn = _doc_lines(CLIN / "Progress_Note_Template.docx")
    for needle in ("Follow the private duty-to-protect steps.",
                   "What was said",
                   "Questions and answers",
                   "Client location",
                   "My judgment",
                   "Who I consulted",
                   "What I did and disclosed",
                   "Attempts that failed",
                   "What I told the client",
                   "What I considered and decided against",
                   "What happens next",
                   "California 24-hour report (agency, time, how)"):
        if needle in _pn:
            ok(f"clinical_forms/Progress_Note_Template.docx [duty to protect]: has '{needle}'")
        else:
            fail(f"clinical_forms/Progress_Note_Template.docx [duty to protect]: MISSING '{needle}'")
    for f, body in _bodies.items():
        _must_not_contain(body, "[GAP", f"{_rel(f)} [unfinished text]")
    _log = _bodies.get(CLIN / "Disclosure_Log.docx", "")
    for needle in ("Date", "Who received it, and their address", "What was disclosed", "Why"):
        _must_contain(_log, needle, "clinical_forms/Disclosure_Log.docx [45 CFR 164.528]")
    # Urgent contact between sessions is by phone, with a callback within 60
    # minutes. It used to go through the portal, which is answered in a day.
    _ic_name = "compliance/Informed_Consent.docx"
    _ic8 = re.search(r"8\. Emergency and crisis care(.*?)9\. Dual relationships",
                     _bodies.get(COMP / "Informed_Consent.docx", ""), re.S)
    _ic8 = _ic8.group(1) if _ic8 else ""
    for needle in (f"call the Therapist at {_phone} at any time",
                   "he will call you back within 60 minutes",
                   "Do not use email, text, or portal messages for anything urgent."):
        _must_contain(_ic8, needle, f"{_ic_name} [urgent contact]")
    _portal_urgent = [s for s in re.split(r"(?<=[.!?])\s+", _bodies.get(COMP / "Informed_Consent.docx", ""))
                      if "portal" in s.lower() and re.search(r"urgen|crisis|emergenc", s, re.I)
                      and not s.startswith("Do not use ")]
    if _portal_urgent:
        fail(f"{_ic_name}: sends urgent contact to the portal: {_portal_urgent[0]!r}")
    else:
        ok(f"{_ic_name}: does not send urgent contact to the portal")
    # The practice line is Google Workspace Voice, under the Workspace BAA, so
    # calls and voicemails are described the same way as email.
    _must_contain(_bodies.get(_sra, ""), f"({_phone}, Google Workspace Voice)", f"{_rel(_sra)} [phone line]")
    _must_contain(_bodies.get(_sra, ""), "both under the Google Workspace BAA", f"{_rel(_sra)} [phone line]")
    _priv = (WEB / "privacy.html").read_text(encoding="utf-8")
    _must_contain(_priv, "Emails and voicemails are stored in the practice's Google Workspace account",
                  "website/privacy.html [voicemail]")
    _must_not_contain(_priv, "phone provider", "website/privacy.html [voicemail]")
    _first = re.compile(r"first session|initial session|intake|90791|getting oriented", re.I)
    _mins = re.compile(r"(\d+)(?:\s*[-\u2013]\s*(\d+))?[\s-]*min", re.I)
    _drift = []
    for where, lines in ([(f"website/{p}", _page_lines(p)) for p in LINK_CHECKED]
                         + [(str(_rel(f)), _doc_lines(f)) for f in _bodies]):
        for line in lines:
            for sent in re.split(r"(?<=[.!?])\s+", line):
                if not _first.search(sent):
                    continue
                # The free consultation call has its own length.
                found = _mins.findall(sent)
                got = {a for a, _ in found} - {str(PC.C["fees"]["consultation_minutes"])}
                if any(b for _, b in found) or (got and str(_intake) not in got):
                    _drift.append(f"{where}: '{sent[:120]}'")
    for d in _drift:
        fail(f"first session is {_intake} minutes, but {d}")
    if not _drift:
        ok(f"site and documents: no first-session length other than {_intake} minutes")

    # 8f. Voice guide contains the locked verbatim paragraph
    voice_txt = (ROOT / "Practice_Voice_and_Bio.md").read_text(encoding="utf-8")
    # The guide may wrap at different widths; match on a distinctive
    # middle fragment rather than the whole paragraph.
    for frag in [
        "British people are not exactly famous for spilling our feelings",
        "wall of therapist-speak",
    ]:
        _must_contain(voice_txt, frag, "Practice_Voice_and_Bio.md [voice paragraph]")
    _must_contain(voice_txt, _cbc_attr, "Practice_Voice_and_Bio.md [CBC attribution]")
    _must_contain(voice_txt, _ipt_attr, "Practice_Voice_and_Bio.md [IPT attribution]")

    # 8g. Nothing is using the old hand-entered values that the build
    # scripts should have regenerated. We only guard values that are
    # definitely wrong if they appear; we can't flag every possible
    # typo, only ones we've actively retired. The one retired value so far
    # is the old "PLLC" legal entity, guarded in section 9 below.

    # _headers (served by Cloudflare Workers static assets): must include a CSP that allows the Web3Forms
    # form endpoint, otherwise contact form submissions will be blocked in
    # production. These are failures (not warnings) because a missing rule
    # here is a silent user-facing bug.
    headers_path = WEB / "_headers"
    if headers_path.exists():
        headers_txt = headers_path.read_text(encoding="utf-8")
        for needle, label in [
            ("Strict-Transport-Security",      "HSTS header"),
            ("X-Frame-Options: DENY",          "X-Frame-Options: DENY"),
            ("Content-Security-Policy",        "CSP header"),
            ("form-action 'none'",             "CSP allows no form submissions"),
            ("fonts.googleapis.com",           "CSP allows Google Fonts CSS"),
            ("fonts.gstatic.com",              "CSP allows Google Fonts webfonts"),
            ("frame-ancestors 'none'",         "CSP frame-ancestors locked"),
        ]:
            if needle in headers_txt:
                ok(f"website/_headers: {label}")
            else:
                fail(f"website/_headers: missing {label}")
        _must_not_contain(headers_txt, "web3forms", "website/_headers [Web3Forms removed from CSP]")
    else:
        fail("website/_headers missing (Cloudflare will not set security headers)")

    # wrangler.jsonc: the site is a Cloudflare Worker serving static assets,
    # and assets.directory must be `website`. Pointed at the repo root, it
    # would publish tools/ and everything else in the checkout. (This replaces
    # the old netlify.toml publish-directory check; Netlify no longer hosts
    # the site and netlify.toml was removed on 30 Nov 2026.)
    import json as _json
    wrangler = ROOT / "wrangler.jsonc"
    if wrangler.exists():
        # JSONC: drop whole-line // comments before parsing.
        _lines = [l for l in wrangler.read_text(encoding="utf-8").splitlines()
                  if not l.lstrip().startswith("//")]
        try:
            _assets = _json.loads("\n".join(_lines)).get("assets", {})
        except ValueError as e:
            _assets = None
            fail(f"wrangler.jsonc does not parse: {e}")
        if _assets is not None:
            if _assets.get("directory") == "website":
                ok("wrangler.jsonc: assets directory is 'website'")
            else:
                fail(f"wrangler.jsonc: assets directory is {_assets.get('directory')!r}, "
                     "not 'website' — the Worker would publish the wrong folder")
            if _assets.get("not_found_handling") == "404-page":
                ok("wrangler.jsonc: missing URLs get website/404.html")
            else:
                fail("wrangler.jsonc: assets.not_found_handling is not '404-page'")
    else:
        fail("wrangler.jsonc missing (Cloudflare cannot locate the site folder)")
    if (ROOT / "netlify.toml").exists():
        fail("netlify.toml is back: hosting is Cloudflare Workers, see README.md")
    else:
        ok("no netlify.toml (hosting is Cloudflare Workers)")

    # 8g-form. The Web3Forms contact form came off the site on 14 Dec 2026:
    # Web3Forms signs no BAA, and the form asked "What brings you in?". No
    # page may carry a form, a Web3Forms endpoint or an access key until a
    # BAA-covered replacement (SimplePractice's widget) is deliberately added,
    # at which point this check and the CSP form-action change together.
    for page in LINK_CHECKED:
        txt = page_path(page).read_text(encoding="utf-8")
        for needle in ("<form", "web3forms", "access_key"):
            _must_not_contain(txt.lower(), needle, f"website/{page} [no contact form]")
    for f in sorted([*WEB.rglob("*"), *PARKED.rglob("*")]):
        if f.is_file() and f.suffix in (".html", ".js", ".css", ".txt", ".xml", ".md", ""):
            if "web3forms" in f.read_text(encoding="utf-8", errors="ignore").lower():
                fail(f"{f.relative_to(ROOT)}: still mentions Web3Forms")

    # 8h. Markers are present in every website page (so future rebuilds work)
    for page in PAGES:
        txt = page_path(page).read_text(encoding="utf-8")
        if "<!--@block:nav-->" in txt and "<!--/@block:nav-->" in txt:
            ok(f"website/{page}: has nav block markers")
        else:
            fail(f"website/{page}: missing nav block markers")
        if "<!--@block:footer-->" in txt and "<!--/@block:footer-->" in txt:
            ok(f"website/{page}: has footer block markers")
        else:
            fail(f"website/{page}: missing footer block markers")


# --- 8i. Every page has a cache rule in _headers ---
section("Cache headers")
# The _headers cache policy is keyed on the URLs Cloudflare actually serves,
# which are extensionless, so it cannot be derived from the filenames by
# pattern. That makes it a hand-maintained list, and a hand-maintained list
# that mirrors another list will drift. This is the check that stops it.
#
# It is worth checking because the failure is invisible: a page with no rule
# is still served, just with Pages' default max-age=0, and nothing about the
# site looks wrong. That is exactly how the previous `/*.html` rule went
# unnoticed from launch — it matched only the .html redirects, never a page.
_headers_txt = (WEB / "_headers").read_text(encoding="utf-8")
_rules = set(re.findall(r"^(/\S*)$", _headers_txt, re.M))

for _page in PAGES:
    if _page == TRAINING_PAGE and not TRAINING_SHOWN:
        continue  # not published: section 8j checks that it has no rule
    _url = "/" if _page == "index.html" else "/" + _page[:-len(".html")]
    if _url in _rules:
        ok(f"_headers: {_url} has a cache rule")
    else:
        fail(f"_headers: no cache rule for {_url} — it would be served with "
             f"Cloudflare's default max-age=0 (add '{_url}' to website/_headers)")

# Assets are matched by extension and must keep their long cache.
for _glob in ("/*.css", "/*.js", "/*.svg", "/images/*"):
    if _glob in _rules:
        ok(f"_headers: {_glob} still has a cache rule")
    else:
        fail(f"_headers: the {_glob} cache rule has gone")

# --- 8j. The training page follows its switch (training.shown) ---
#
# Off: the page and its home page section are kept in parked/, and nothing the
# site publishes links to it or mentions the training. /for-teams goes to the
# home page with a temporary redirect. On: the page is back in every place it
# was taken out of. parked/README.md lists the steps for bringing it back.
section("Training page switch")
_t = PC.C["training"]
_redirect_lines = []
if (WEB / "_redirects").exists():
    _redirect_lines = [l.split() for l in (WEB / "_redirects").read_text(encoding="utf-8").splitlines()
                       if l.strip() and not l.startswith("#")]
_training_redirects = {l[0]: l[1:] for l in _redirect_lines if l[0].startswith("/for-teams")}
_sitemap_txt = (WEB / "sitemap.xml").read_text(encoding="utf-8")
_home_section = PARKED / "for-teams-home-section.html"
_public_pages = sorted(WEB.rglob("*.html"))
if not TRAINING_SHOWN:
    for f in (PARKED / TRAINING_PAGE, _home_section):
        if f.exists() and f.stat().st_size > 0:
            ok(f"{f.relative_to(ROOT)}: kept")
        else:
            fail(f"{f.relative_to(ROOT)}: MISSING. The page is parked, not deleted")
    if _home_section.exists():
        _must_contain(_home_section.read_text(encoding="utf-8"), 'href="for-teams"',
                      "parked/for-teams-home-section.html [link to the page]")
    if (WEB / TRAINING_PAGE).exists():
        fail(f"website/{TRAINING_PAGE}: published while training.shown is false")
    else:
        ok(f"website/{TRAINING_PAGE}: not published")
    _training_words = ("for-teams", _t["nav_label"], _t["program_name"], _t["positioning_tagline"],
                       "skills training", "workshop", "for teams", "business training", "training for",
                       "high-pressure</span> teams", "high-pressure teams")
    for f in _public_pages:
        # Comments and tags are both searched: anyone can read the page source.
        _src = re.sub(r"\s+", " ", f.read_text(encoding="utf-8")).lower()
        _hits = [w for w in _training_words if w.lower() in _src]
        if _hits:
            fail(f"website/{f.name}: mentions the training while training.shown is false: {', '.join(_hits)}")
        else:
            ok(f"website/{f.name}: no link to or mention of the training")
    _must_not_contain(_sitemap_txt, "for-teams", "website/sitemap.xml [training not shown]")
    _must_not_contain(_headers_txt, "for-teams", "website/_headers [training not shown]")
    for _from in ("/for-teams", "/for-teams/", "/for-teams.html"):
        if _training_redirects.get(_from) == ["/", "302"]:
            ok(f"_redirects: {_from} goes to the home page (302)")
        else:
            fail(f"_redirects: {_from} must go to / with a temporary 302, found {_training_redirects.get(_from)}")
else:
    for f in (PARKED / TRAINING_PAGE, _home_section):
        if f.exists():
            fail(f"{f.relative_to(ROOT)}: still parked while training.shown is true")
    for page in [p for p in PAGES] + ["404.html"]:
        _nav = re.search(r'<ul class="nav-links"[\s\S]*?</ul>', page_path(page).read_text(encoding="utf-8"))
        _must_contain(_nav.group(0) if _nav else "", f'>{_t["nav_label"]}</a>', f"website/{page} [training in the menu]")
    _must_contain((WEB / "index.html").read_text(encoding="utf-8"), '<a href="for-teams" class="arrow">',
                  "website/index.html [training section]")
    _must_contain(_sitemap_txt, "<loc>https://simonparker.com/for-teams</loc>", "website/sitemap.xml [training shown]")
    if _training_redirects:
        fail("_redirects: /for-teams still redirects while training.shown is true")
    else:
        ok("_redirects: /for-teams is not redirected")


# --- 9. The retired legal name must not come back ---
section("Retired legal name")
# The practice converted from a Texas PLLC to a Pennsylvania LLC with effect
# from 2026-09-30: same entity, same EIN, one letter different. That is
# exactly the kind of change that gets most of the way done and then sits
# half-finished. Telehealth_Consent.docx kept the old name on its client
# signature page through the entire rename because nothing checked that
# document at all (see DOCX_MARKERS above), and it took a person reading it
# to catch that. So rather than only asserting that the new name is present
# where we expect it, assert that the old name is absent from everything the
# build scripts produce. A stale name then has to fail a check.
RETIRED_NAME = "PLLC"
# Records of the conversion itself are the one place the old name belongs, and
# they are exempted by path so that the check stays absolute everywhere else.
#
# The walk below covers generated artefacts only, so some of these paths are
# not reached today. They are declared anyway: a guard that passes because of
# what it happens not to look at, rather than because of what it has decided
# to allow, starts failing the moment someone widens its scope, and whoever
# widens it then has to work out from scratch which hits were deliberate.
RETIRED_NAME_EXEMPT = {
    # What Texas and Pennsylvania actually received, and the worksheet that
    # names the entity being converted.
    COMP / "Conversion_Filing_Package_Worksheet.docx",
    ROOT / "conversion-filings",
    ROOT / "compressed",
    # The pre-rename snapshot of all 16 documents, kept as the rollback path
    # for the 2026-10-17 regeneration. 39 occurrences, all of them the point.
    ROOT / "docs-backup-2026-10-17",
    # Narrative records that describe the conversion and are meant to go on
    # naming the old entity: the handover account, the file index's reference
    # to the reminders file by its filename, the website PR description, and
    # the conversion reminder calendar, whose remaining hits are the
    # conversion events themselves plus a general statement of PA law.
    ROOT / "HANDOVER.md",
    ROOT / "FILE_INDEX.md",
    ROOT / "Website_PR_Description.md",
    ROOT / "Simon_Parker_Therapy_PLLC_Reminders.ics",
}


def _retired_name_exempt(path: Path) -> bool:
    return any(q in RETIRED_NAME_EXEMPT for q in (path, *path.parents))


for p in sorted(list(WEB.rglob("*.html"))
                + list(PARKED.rglob("*.html"))
                + list(COMP.rglob("*.docx"))
                + list(CLIN.rglob("*.docx"))):
    if p.name.startswith("~$"):   # Word lock file, not a document
        continue
    rel = p.relative_to(ROOT)
    if _retired_name_exempt(p):
        ok(f"{rel}: exempt — record of the conversion filing itself")
        continue
    body = _docx_text(p) if p.suffix == ".docx" else p.read_text(encoding="utf-8")
    if RETIRED_NAME in body:
        fail(f"{rel}: retired legal name '{RETIRED_NAME}' is back "
             f"({body.count(RETIRED_NAME)}x) — rebuild it from practice_constants.json")
    else:
        ok(f"{rel}: free of the retired '{RETIRED_NAME}' name")


# --- Summary ---
section("Summary")
print(f"{len(OK)} checks passed, {len(WARN)} warnings, {len(FAIL)} failures.")
if FAIL:
    print("\nFAILURES:")
    for m in FAIL: print(f"  - {m}")
    sys.exit(1)
if WARN:
    print("\nWarnings:")
    for m in WARN: print(f"  - {m}")
print("\nRestore verified.")
