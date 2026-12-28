/*
 * practice_constants.js
 *
 * Loads practice_constants.json and exposes convenience strings used across
 * build_docs.js, build_clinical_forms.js, and build_website.js.
 *
 * Edit practice_constants.json — NOT this file — to change the practice's
 * focus, voice, fees, licences, or contact details. Then rerun:
 *
 *     npm --prefix tools run build
 *     node tools/build_website.js
 *     python3 tools/verify.py
 */

const fs = require('fs');
const path = require('path');

const JSON_PATH = path.join(__dirname, 'practice_constants.json');
const RAW = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));

// Private values (the office street address, the tax ID) live in a gitignored file,
// because this repository is public. It is optional here so the website can
// build without it; the document builders call requirePrivate() instead.
const PRIVATE_PATH = path.join(__dirname, 'practice_constants.private.json');
const PRIVATE = fs.existsSync(PRIVATE_PATH)
  ? JSON.parse(fs.readFileSync(PRIVATE_PATH, 'utf8'))
  : null;
function requirePrivate(key) {
  if (!PRIVATE || !PRIVATE[key]) {
    throw new Error(`tools/practice_constants.private.json is missing "${key}". ` +
      'The client documents need it; restore the private file ' +
      '(it is gitignored) before building them.');
  }
  return PRIVATE[key];
}

// Licences for every generated document. A licence with
// show_on_documents: false (Texas, from 14 Dec 2026) is dropped here, so no
// builder can print it. The full list stays in RAW.licenses for the records.
const C = { ...RAW, licenses: RAW.licenses.filter(l => l.show_on_documents !== false) };

// --- Derived strings ----------------------------------------------------

// "PA LCSW CW024575 · TX LCSW 103592 · CA LCSW 95685"
const licenseLine = C.licenses
  .map(l => `${l.abbr} ${l.profession} ${l.number}`)
  .join(' · ');

// Multiline form for letterheads / footers
const licenseLines = C.licenses
  .map(l => `${l.state} ${l.profession} #${l.number}`);

// "LCSW · PA CW024575, TX 103592, CA 95685"
const credentialsCompact =
  `${C.identity.clinician_credentials} · ` +
  C.licenses.map(l => `${l.abbr} ${l.number}`).join(', ');

// Money helpers
const money = n => (n === 0 ? 'Free' : `$${n}`);
const feeRow = (label, price) => `${label}: ${money(price)}`;

// Practice block used in document headers
const practiceHeaderBlock = [
  C.identity.legal_entity,
  `${C.identity.clinician_with_credentials}  |  NPI ${C.registry.npi}`,
  licenseLine,
  `${C.contact.email}  |  ${C.contact.phone}`,
];

// Footer line for compliance documents
const complianceFooter =
  `${C.identity.legal_entity} · NPI ${C.registry.npi} · ` +
  `${licenseLine} · ${C.contact.email}`;

// Website footer license column
const websiteFooterLicenses = licenseLines.concat([
  `NPI ${C.registry.npi}`,
  `Taxonomy ${C.registry.taxonomy_code}`,
]);

// Fee summary lines
const feeSummary = {
  consultation: `${C.fees.consultation_label}: ${money(C.fees.consultation_price_usd)}`,
  short:        `${C.fees.session_50min_label}: ${money(C.fees.session_50min_price_usd)}`,
};

// Full framework sentence used in intake / approach
const frameworksSentence =
  `I primarily draw on ${C.frameworks.cbc.short} (${C.frameworks.cbc.attribution}) ` +
  `and ${C.frameworks.ipt.short} (${C.frameworks.ipt.attribution}).`;

const frameworksCitations = [
  C.frameworks.cbc.citation,
  C.frameworks.ipt.citation,
];

// Niche sentence used in bios and landing pages
const nicheSentence =
  `I work with ${C.niche.audience} with ${C.niche.areas_sentence}.`;

// Crisis line used in every document footer and website footer
const crisisLine = C.crisis.line_full;

// "A and B" / "A, B, and C"
const andList = xs => xs.length <= 2 ? xs.join(' and ')
  : xs.slice(0, -1).join(', ') + ', and ' + xs[xs.length - 1];

// Every framework the practice offers, for documents. Psychodynamic therapy is
// listed only while frameworks.psychodynamic.offered is true. It has no
// attribution yet (Simon to supply), so none is printed for it.
const frameworksList = [
  `${C.frameworks.cbc.short} (following ${C.frameworks.cbc.attribution})`,
  `${C.frameworks.ipt.name} (following ${C.frameworks.ipt.attribution})`,
  ...(C.frameworks.psychodynamic.offered
    ? [C.frameworks.psychodynamic.attribution
        ? `${C.frameworks.psychodynamic.short} (following ${C.frameworks.psychodynamic.attribution})`
        : C.frameworks.psychodynamic.short]
    : []),
];

// Telehealth-only wording for client documents (office sublease addendum, 14 Dec 2026).
const telehealthStates = andList(C.licenses.map(l => l.state));
const telehealthOnlySentence =
  `All services are provided by secure telehealth only (video, with phone as a backup if video fails), to clients located in ${telehealthStates} at the time of each session. The Practice does not offer in-person sessions.`;
function doNotVisitSentence() {
  return `Please do not come to the Practice's business address (${requirePrivate('business_address')}). It is an administrative address only, and no sessions or client visits take place there.`;
}

// Insurance wording for client documents. No insurer is named (decided
// 14 Dec 2026), so it stays true whichever panels approve.
const insuranceSentence =
  'The Practice bills your plan directly when it is in network with your plan.';
const costShareSentence =
  'You are responsible for any copay, coinsurance, or deductible your plan sets, due at the time of service.';
const selfPaySentence =
  `Self-pay is available on request at $${C.fees.session_50min_price_usd} per 50-minute session. If you pay for yourself, you receive a Good Faith Estimate in writing before the first session (federal No Surprises Act). The first session is ${C.fees.intake_minutes} minutes; its fee is shown on your Good Faith Estimate.`;
const missedSessionSentence =
  `Late cancellations (less than ${C.billing.late_cancel_hours} hours' notice) and missed sessions are charged to you at $${C.billing.late_cancel_fee_usd}. Insurers do not pay for missed sessions.`;

// --- Single export ------------------------------------------------------

module.exports = {
  // Raw
  ...C,
  raw: C,

  // Derived
  licenseLine,
  licenseLines,
  credentialsCompact,
  practiceHeaderBlock,
  complianceFooter,
  websiteFooterLicenses,
  feeSummary,
  frameworksSentence,
  frameworksCitations,
  nicheSentence,
  crisisLine,
  frameworksList,
  telehealthOnlySentence,
  doNotVisitSentence,
  insuranceSentence,
  costShareSentence,
  selfPaySentence,
  missedSessionSentence,
  allLicenses: RAW.licenses,

  // Helpers
  andList,
  requirePrivate,
  money,
  feeRow,
};
