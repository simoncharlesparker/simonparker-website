// Build all five compliance documents for Simon Parker Therapy, LLC.
// Sources ALL practice strings (names, licences, NPI, fees, framework
// attributions, phone, email, niche language) from tools/practice_constants.json
// via the practice_constants.js helper. To edit the practice's focus, voice,
// licences, fees, or contact details, edit practice_constants.json — NOT this
// file — then rerun `npm --prefix tools run build`.
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, AlignmentType, LevelFormat,
  HeadingLevel, BorderStyle, WidthType, ShadingType,
  PageNumber, TabStopType, TabStopPosition
} = require('docx');

const C = require('./practice_constants');

const OUT = path.join(__dirname, '..', 'compliance');
fs.mkdirSync(OUT, { recursive: true });

// ---------- convenience values drawn from constants ----------
const LICENSE_SENTENCE = C.andList(C.licenses.map(l => `${l.state} (${l.number})`));
const PRIVACY_EMAIL = `privacy@${C.contact.website}`;
const CBC_SENTENCE = `Beckian Cognitive Behavioral Therapy combined with Rational Emotive Behavior Therapy (following ${C.frameworks.cbc.attribution})`;
const IPT_SENTENCE = `Interpersonal Psychotherapy (following ${C.frameworks.ipt.attribution})`;
// No attribution until Simon supplies one (practice_constants.json); none is invented here.
const PSY_SENTENCE = C.frameworks.psychodynamic.attribution
  ? `${C.frameworks.psychodynamic.short} (following ${C.frameworks.psychodynamic.attribution})`
  : C.frameworks.psychodynamic.short;
// Telehealth-only (office sublease addendum, 14 Dec 2026). Throws if the
// private constants file with the business address is missing.
const TELEHEALTH_ONLY = C.telehealthOnlySentence;
const DO_NOT_VISIT = C.doNotVisitSentence();
const STATE_ABBRS = C.licenses.map(l => l.abbr).join(', ');
const FEE_50 = `$${C.fees.session_50min_price_usd}`;

// ---------- shared helpers ----------
const PAGE = { width: 12240, height: 15840 };
const MARGIN = { top: 1440, right: 1440, bottom: 1440, left: 1440 };
const CONTENT_WIDTH = PAGE.width - MARGIN.left - MARGIN.right; // 9360

const STYLES = {
  default: { document: { run: { font: 'Arial', size: 22 } } },
  paragraphStyles: [
    { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
      run: { size: 32, bold: true, font: 'Arial' },
      paragraph: { spacing: { before: 320, after: 180 }, outlineLevel: 0 } },
    { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
      run: { size: 26, bold: true, font: 'Arial' },
      paragraph: { spacing: { before: 280, after: 140 }, outlineLevel: 1 } },
    { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
      run: { size: 23, bold: true, font: 'Arial' },
      paragraph: { spacing: { before: 200, after: 80 }, outlineLevel: 2 } },
  ],
};

const NUMBERING = {
  config: [
    { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•',
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    { reference: 'numbers', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.',
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
  ],
};

function p(text, opts = {}) {
  const runs = Array.isArray(text) ? text : [new TextRun({ text, ...opts })];
  return new Paragraph({
    children: runs,
    spacing: { after: 140, line: 300 },
    alignment: opts.align || AlignmentType.LEFT,
  });
}
function h1(t) { return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t, bold: true })] }); }
function h2(t) { return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t, bold: true })] }); }
function h3(t) { return new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: t, bold: true })] }); }
function bullet(t) { return new Paragraph({ numbering: { reference: 'bullets', level: 0 }, children: [new TextRun(t)], spacing: { after: 80, line: 300 } }); }
function num(t)    { return new Paragraph({ numbering: { reference: 'numbers', level: 0 }, children: [new TextRun(t)], spacing: { after: 80, line: 300 } }); }
function spacer()  { return new Paragraph({ children: [new TextRun('')] }); }
function hr() {
  return new Paragraph({
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '7A8B6F', space: 1 } },
    children: [new TextRun('')],
    spacing: { before: 120, after: 120 },
  });
}

function signatureBlock(label) {
  return [
    new Paragraph({
      children: [
        new TextRun({ text: `${label}: ` }),
        new TextRun({ text: '_______________________________________________' }),
        new TextRun({ text: '\tDate: ' }),
        new TextRun({ text: '_______________' }),
      ],
      tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
      spacing: { before: 300, after: 140 },
    }),
  ];
}

// Standard header: practice identity
function makeHeader(docTitle) {
  return new Header({
    children: [
      new Paragraph({
        children: [
          new TextRun({ text: C.identity.legal_entity, bold: true }),
          new TextRun({ text: `\t${docTitle}`, color: '555555' }),
        ],
        tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
      }),
    ],
  });
}

function makeFooter() {
  return new Footer({
    children: [
      new Paragraph({
        children: [
          new TextRun({ text: 'Confidential — for internal/practice use', color: '777777', size: 18 }),
          new TextRun({ text: '\tPage ', size: 18, color: '777777' }),
          new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '777777' }),
          new TextRun({ text: ' of ', size: 18, color: '777777' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '777777' }),
        ],
        tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
      }),
    ],
  });
}

function buildDoc(title, children) {
  return new Document({
    styles: STYLES,
    numbering: NUMBERING,
    creator: C.identity.legal_entity,
    title,
    sections: [{
      properties: { page: { size: PAGE, margin: MARGIN } },
      headers: { default: makeHeader(title) },
      footers: { default: makeFooter() },
      children,
    }],
  });
}

async function writeDoc(filename, doc) {
  const buf = await Packer.toBuffer(doc);
  const p = path.join(OUT, filename);
  fs.writeFileSync(p, buf);
  console.log(`Wrote ${p} (${buf.length.toLocaleString()} bytes)`);
}

// ---------- 1) Informed Consent ----------
function consentChildren() {
  return [
    h1('Informed Consent for Psychotherapy'),
    p(`${C.identity.legal_entity} ("the Practice")`),
    p([
      new TextRun({ text: 'Version 1.1 — revised ', bold: true }),
      new TextRun('December 22, 2026 (confidentiality, and urgent contact between sessions).'),
    ]),
    p(`This document describes the services ${C.identity.clinician_with_credentials} ("the Therapist") provides, your rights as a client, and the mutual expectations that shape our work together. Please read it in full, raise any questions, and sign below. Therapy begins only when consent is informed.`),

    h2('1. About the therapist'),
    p(`${C.identity.clinician_with_credentials} — licensed clinical social worker in ${LICENSE_SENTENCE}. NPI ${C.registry.npi}. Trained in ${CBC_SENTENCE}, ${IPT_SENTENCE}, and ${PSY_SENTENCE}.`),

    h2('2. Therapeutic services'),
    p(`The Therapist provides outpatient psychotherapy to ${C.niche.audience} with ${C.niche.areas_sentence}, using ${C.niche.approaches_short}.`),
    p(`${TELEHEALTH_ONLY} ${DO_NOT_VISIT}`, { bold: true }),
    p('Therapy is a collaborative process. Benefits may include reduced distress, improved relationships, and new skills for managing difficulty. Risks may include the temporary resurfacing of difficult memories or emotions. Progress varies; the Therapist cannot guarantee a specific outcome.'),

    h2('3. Appointments, cancellation, and lateness'),
    bullet(`The first session is ${C.fees.intake_minutes} minutes. Later sessions are 50 minutes unless otherwise agreed.`),
    bullet(`Please cancel or reschedule at least ${C.billing.late_cancel_hours} hours in advance. ${C.missedSessionSentence}`),
    bullet('If the Therapist runs late, the remaining session time is honored; if the full length cannot be completed, a prorated credit applies.'),

    h2('4. Fees and payment'),
    bullet(`Individual session (50 min): ${FEE_50}. Initial 15-minute consultation: free.`),
    bullet(`${C.insuranceSentence} ${C.costShareSentence}`),
    bullet('Payment is due at the time of service. A valid credit or debit card is kept on file via a HIPAA-compliant processor.'),
    bullet(C.selfPaySentence),

    h2('5. Telehealth'),
    p('Telehealth sessions are conducted via a HIPAA-compliant video platform. You are responsible for ensuring a private, stable connection on your end, and for being in a jurisdiction in which the Therapist is licensed. Telehealth is not appropriate for all presentations. Because the Practice does not offer in-person sessions, the Therapist may recommend referral to a local in-person clinician or a higher level of care if clinically indicated.'),

    h2('6. Confidentiality'),
    p('Communications are confidential and protected by federal and state law, with the following exceptions:'),
    bullet('There is a serious risk that you will harm yourself or someone else, or you make a serious threat to harm another person or an identifiable group of people. If this happens, I may contact the police, the person at risk, or others who can help keep people safe. I will tell you first if it is safe to do so.'),
    bullet('Suspected abuse or neglect of a child, dependent adult, or elder — mandated reporting.'),
    bullet('A valid court order that compels disclosure.'),
    bullet('Coordination of care with other providers, only with your signed release.'),
    p('For any other disclosure, the Therapist will discuss it with you beforehand when reasonable. The Therapist releases only the minimum information necessary.'),

    h2('7. Records, electronic communication, and social media'),
    bullet('Clinical records are maintained in a HIPAA-compliant electronic health record system and retained per state law (minimum 7 years for adults).'),
    bullet('Email and text are suitable for scheduling only, not for clinical content. Secure messaging is available through the client portal.'),
    bullet('The Therapist does not accept "friend" or connection requests from clients on social media, and does not view clients\' social media profiles.'),

    h2('8. Emergency and crisis care'),
    p(`The Practice is not a crisis service. ${C.crisisLine} If you need urgent help between sessions, call the Therapist at ${C.contact.phone} at any time. If he does not pick up, he will call you back within 60 minutes. Do not wait for a call back if you or someone else is in immediate danger. If he has not called back within 60 minutes, or you need to talk to someone sooner, call or text 988. At your first session, you and the Therapist complete a written crisis plan, and you keep a copy. Do not use email, text, or portal messages for anything urgent. Portal messages receive a response within one business day.`),

    h2('9. Dual relationships'),
    p('To preserve the integrity of your care, the Therapist does not enter non-therapeutic relationships with clients (personal, business, or social). If a conflict of interest arises — shared social circles, workplaces, or similar — the Therapist will address it openly with you.'),

    h2('10. Ending therapy'),
    p('You may end therapy at any time. The Therapist may recommend referral to another provider if your needs fall outside the Therapist\'s scope or if ethical concerns arise. Where possible, a final session is scheduled to close the work well and, if helpful, to coordinate onward care.'),

    h2('11. Complaints'),
    p('If you are dissatisfied, please raise it with the Therapist first. You also retain the right to contact the state licensing board in the jurisdiction where services are rendered.'),

    h2('12. Contacting the practice'),
    p('For scheduling, administrative questions, or to raise a concern between sessions:'),
    bullet(`Phone: ${C.contact.phone}`),
    bullet(`Email (scheduling and administrative only — not for clinical content): ${C.contact.email}`),
    bullet(`Secure messaging for clinical questions: via the client portal.`),

    hr(),
    h2('Acknowledgment and consent'),
    p(`I have read this document, I have had the opportunity to ask questions, and I voluntarily consent to receive psychotherapy from ${C.identity.clinician_with_credentials} under the terms above.`),
    ...signatureBlock('Client printed name'),
    ...signatureBlock('Client signature'),
    ...signatureBlock('Therapist signature'),
  ];
}

// ---------- 2) Notice of Privacy Practices ----------
function nppChildren() {
  return [
    h1('Notice of Privacy Practices'),
    p([
      new TextRun({ text: 'Effective date: ', bold: true }),
      new TextRun('December 22, 2026'),
    ]),
    p('THIS NOTICE DESCRIBES HOW MEDICAL INFORMATION ABOUT YOU MAY BE USED AND DISCLOSED AND HOW YOU CAN GET ACCESS TO THIS INFORMATION. PLEASE REVIEW IT CAREFULLY.', { bold: true }),

    h2('Our commitment'),
    p(`${C.identity.legal_entity} ("we," "us") is committed to protecting the privacy of your protected health information ("PHI"). This notice is provided in accordance with the Health Insurance Portability and Accountability Act (HIPAA) and the HITECH Act.`),

    h2('Uses and disclosures for treatment, payment, and operations'),
    bullet('Treatment: coordination with other providers you authorize, or in emergency situations.'),
    bullet('Payment: sharing the minimum information necessary to secure payment (e.g., submitting claims to your health plan).'),
    bullet('Healthcare operations: quality improvement, case consultation with PHI de-identified where possible, legal and compliance review.'),

    h2('Uses and disclosures that require your written authorization'),
    p('Except as described below, we will not use or disclose your PHI without your written authorization. You may revoke an authorization at any time, in writing, for uses or disclosures that have not already occurred.'),
    bullet('Psychotherapy notes beyond what is required for routine operations.'),
    bullet('Marketing communications.'),
    bullet('Sale of PHI — we do not and will not sell PHI.'),

    h2('Uses and disclosures permitted or required without your authorization'),
    bullet('When required by law. Examples are a valid court order, a subpoena with appropriate legal process, and a warning or police report that state law requires when a client makes a serious threat of violence.'),
    bullet('Public health activities and reporting of abuse, neglect, or domestic violence as required by state law.'),
    bullet('To prevent or lessen a serious and imminent threat to your health or safety, or to another person or the public. We share information only with people reasonably able to prevent or lessen the threat, including the person at risk and the police.'),
    bullet('Workers\' compensation, as authorized by applicable law.'),
    bullet('Health oversight activities, coroners, law enforcement, and specialized government functions per HIPAA.'),

    h2('Your rights'),
    bullet('Right to request restrictions on uses and disclosures. We will try to accommodate reasonable requests but are not required to agree. We must agree if you ask us not to share information with your health plan about a service you have paid for in full yourself, unless the law requires us to share it.'),
    bullet('Right to confidential communications by alternative means or at alternative locations.'),
    bullet('Right to access and obtain a copy of your PHI within 30 days (a reasonable fee may apply).'),
    bullet('Right to request an amendment of your PHI if you believe it is incorrect or incomplete.'),
    bullet('Right to a list (an "accounting") of certain disclosures we made in the six years before your request, including disclosures to the police or a person at risk. It gives the date, who received the information, what was shared, and why. We respond within 60 days, or tell you if we need up to 30 more. The first list in any 12 months is free.'),
    bullet('Right to a paper copy of this notice even if you agreed to receive it electronically.'),
    bullet('Right to be notified following a breach of your unsecured PHI.'),

    h2('Our duties'),
    p('We are required by law to maintain the privacy and security of your PHI, provide this notice, abide by its terms currently in effect, and notify you of any breach of unsecured PHI. We reserve the right to change this notice and to make the revised notice effective for all PHI we maintain. Revised notices will be posted on our website, sent to you on request, and made available through the client portal.'),

    h2('How to contact us or file a complaint'),
    p('To exercise any of the rights above, or if you believe your privacy rights have been violated, contact the Practice Privacy Officer:'),
    bullet(`${C.identity.clinician_with_credentials} — Privacy Officer`),
    bullet(`Email: ${PRIVACY_EMAIL} (use the secure portal for PHI)`),
    bullet(`Phone: ${C.contact.phone}`),
    p('You may also file a complaint with the U.S. Department of Health and Human Services, Office for Civil Rights, at www.hhs.gov/ocr/privacy. No client will be retaliated against for filing a complaint.'),

    hr(),
    h2('Acknowledgment of receipt'),
    p(`I acknowledge that I have received a copy of the Notice of Privacy Practices for ${C.identity.legal_entity}.`),
    ...signatureBlock('Client signature'),
  ];
}

// ---------- 3) Good Faith Estimate ----------
function gfeChildren() {
  const gfeTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [4680, 4680],
    rows: [
      ['Client name', '_________________________________________'],
      ['Date of birth', '_______________________'],
      ['Date estimate provided', '_______________________'],
      ['Expected diagnosis/reason (if known)', '_________________________________________'],
      ['Diagnosis code (ICD-10), if a diagnosis has been made', '_______________________'],
      ['Date of first scheduled session (if scheduled)', '_______________________'],
      ['Service location', 'Telehealth only (no in-person sessions)'],
    ].map(([a, b]) => new TableRow({ children: [
      new TableCell({
        borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } },
        width: { size: 4680, type: WidthType.DXA },
        shading: { fill: 'F2EEE6', type: ShadingType.CLEAR },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: [new Paragraph({ children: [new TextRun({ text: a, bold: true })] })],
      }),
      new TableCell({
        borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } },
        width: { size: 4680, type: WidthType.DXA },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: [new Paragraph({ children: [new TextRun(b)] })],
      }),
    ] })),
  });

  // Fee rows come from practice_constants.json only: a code is listed when
  // it has a fee there. The 50-minute session's code is priced by
  // fees.session_50min_price_usd, the others by fees.cpt_fees_usd. Codes with
  // no fee are reported by the build, not priced here by guesswork; codes in
  // fees.gfe_excluded_cpt (family therapy) are never listed.
  const CPT_DESCRIPTIONS = {
    diagnostic_eval: 'Psychiatric diagnostic evaluation (intake)',
    individual_45min: 'Individual psychotherapy, 50-minute session (CPT 90834: 38–52 min)',
    individual_60min: 'Individual psychotherapy, 60 minutes (53+ min)',
    crisis_first_60min: 'Psychotherapy for crisis, first 60 minutes',
    crisis_additional_30min: 'Psychotherapy for crisis, each additional 30 minutes',
  };
  const cptFee = key => key === C.fees.session_50min_cpt
    ? C.fees.session_50min_price_usd
    : (C.fees.cpt_fees_usd[key] ?? null);
  const gfeKeys = Object.keys(C.cpt_codes).filter(k => !C.fees.gfe_excluded_cpt.includes(k));
  const unpriced = gfeKeys.filter(k => cptFee(k) === null);
  if (unpriced.length) {
    console.log(`  ! Good Faith Estimate: no fee set for ${unpriced.map(k => `${C.cpt_codes[k]} (${k})`).join(', ')}; not listed.`);
  }
  const feeTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [1800, 4560, 1200, 1800],
    rows: [
      [
        { t: 'CPT code', bold: true },
        { t: 'Service description', bold: true },
        { t: 'Qty', bold: true },
        { t: 'Fee per session', bold: true },
      ],
      ...gfeKeys.filter(k => cptFee(k) !== null).map(k => [
        { t: C.cpt_codes[k] },
        { t: CPT_DESCRIPTIONS[k] || k },
        { t: '—' },
        { t: `$${cptFee(k)}` },
      ]),
    ].map((row, rowIdx) => new TableRow({ children: row.map((c, i) => new TableCell({
      borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } },
      width: { size: [1800, 4560, 1200, 1800][i], type: WidthType.DXA },
      shading: rowIdx === 0 ? { fill: '7A8B6F', type: ShadingType.CLEAR } : { fill: 'FFFFFF', type: ShadingType.CLEAR },
      margins: { top: 80, bottom: 80, left: 120, right: 120 },
      children: [new Paragraph({ children: [new TextRun({ text: c.t, bold: !!c.bold, color: rowIdx === 0 ? 'FFFFFF' : '222222' })] })],
    })) })),
  });

  return [
    h1('Good Faith Estimate'),
    p('Federal No Surprises Act — estimate of expected charges for psychotherapy services, for clients who are uninsured or are not using insurance (self-pay).'),
    p('Under the federal No Surprises Act (effective January 1, 2022), health care providers need to give clients who don\'t have insurance, or who are not using insurance, an estimate of the expected charges for medical items and services. This Good Faith Estimate is based on information known at the time it is created and is an estimate, not a contract. Actual charges may differ based on the services you actually receive.'),
    p('This estimate does not require you to get these services from the Practice or from any provider listed here. The Therapist may recommend other services during your care. Those may need to be scheduled separately and are not included in this estimate.'),

    h2('Provider information'),
    bullet(`Practice: ${C.identity.legal_entity}`),
    // Private: the repo is public, so the EIN is only in the gitignored file.
    bullet(`Tax ID (EIN): ${C.requirePrivate('tax_id')}`),
    bullet(`Provider: ${C.identity.clinician_with_credentials}`),
    bullet(`NPI: ${C.registry.npi}`),
    bullet(`Taxonomy: ${C.registry.taxonomy_code} (${C.registry.taxonomy_label})`),
    bullet(`Licensure: ${LICENSE_SENTENCE}`),
    bullet(`Contact: ${C.contact.phone} · ${C.contact.email}`),
    bullet(`Service location: ${TELEHEALTH_ONLY}`),

    h2('Client and session information'),
    gfeTable,

    spacer(),
    h2('Expected services and fees'),
    feeTable,

    spacer(),
    h2('Expected course of care'),
    p([
      new TextRun({ text: 'Period covered: ', bold: true }),
      new TextRun('______ to ______ (no more than 12 months)'),
    ]),
    p([
      new TextRun({ text: 'Expected frequency: ', bold: true }),
      new TextRun('______'),
    ]),
    p([
      new TextRun({ text: 'Estimated number of sessions: ', bold: true }),
      new TextRun('_______  (typical range 10–24 over the first six months; longer courses are not uncommon.)'),
    ]),
    p([
      new TextRun({ text: 'Expected total across the estimate period: ', bold: true }),
      new TextRun('$________________'),
    ]),

    h2('Your right to dispute'),
    p('If you receive a bill that is at least $400 more than your Good Faith Estimate, you can dispute the bill.'),
    bullet('You may contact the Practice to let us know the billed charges are higher than the estimate. You can ask us to update the bill, negotiate the bill, or ask if there is financial assistance available.'),
    bullet('You may also start a dispute resolution process with the U.S. Department of Health and Human Services. If you choose to use the dispute resolution process, you must start the dispute process within 120 calendar days of the date on the original bill. There is a $25 fee to use the dispute process. If the agency reviewing your dispute agrees with you, you will have to pay the price on this Good Faith Estimate. If the agency disagrees with you and agrees with the Practice, you will have to pay the higher amount.'),
    bullet('Starting a dispute will not affect the quality of the care you receive.'),
    bullet('To learn more and get a form to start the process, go to www.cms.gov/nosurprises or call 1-800-985-3059.'),
    p('For questions or more information about your right to a Good Faith Estimate, visit www.cms.gov/nosurprises.'),
    p('Keep a copy of this Good Faith Estimate in a safe place.'),

    hr(),
    h2('Therapist acknowledgment'),
    ...signatureBlock('Therapist signature'),
    h2('Client acknowledgment'),
    p('I acknowledge receipt of this Good Faith Estimate.'),
    ...signatureBlock('Client signature'),
  ];
}

// ---------- 4) HIPAA Security Risk Assessment ----------
function riskChildren() {
  function rankRow(area, threat, likelihood, impact, rating, controls) {
    return new TableRow({ children: [area, threat, likelihood, impact, rating, controls].map((t, i) => new TableCell({
      borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } },
      width: { size: [1400, 2400, 1000, 1000, 1160, 2400][i], type: WidthType.DXA },
      margins: { top: 80, bottom: 80, left: 120, right: 120 },
      children: [new Paragraph({ children: [new TextRun({ text: t, size: 20 })] })],
    })) });
  }
  const headerRow = new TableRow({ children: ['Area', 'Threat / vulnerability', 'Likelihood', 'Impact', 'Risk rating', 'Existing / planned controls'].map((t, i) => new TableCell({
    borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } },
    width: { size: [1400, 2400, 1000, 1000, 1160, 2400][i], type: WidthType.DXA },
    shading: { fill: '7A8B6F', type: ShadingType.CLEAR },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [new Paragraph({ children: [new TextRun({ text: t, bold: true, color: 'FFFFFF', size: 20 })] })],
  })) });

  const rows = [
    ['Workstation', 'Unauthorized physical access to Mac while unattended', 'Low', 'High', 'Medium', 'FileVault enabled; auto-lock 5 min; strong passphrase; screen privacy filter'],
    ['Workstation', 'Malware or unauthorized software', 'Low', 'High', 'Medium', 'OS auto-updates; XProtect; minimal third-party apps; least-privilege user'],
    ['Credentials', 'Weak or reused passwords', 'Medium', 'High', 'High', 'Password manager vault; unique strong passphrases; MFA on every account holding PHI'],
    ['EHR / PM', 'Unauthorized access to SimplePractice', 'Low', 'High', 'Medium', 'SimplePractice with BAA; MFA; role-based access (solo practice); session auto-logout'],
    ['Email', 'PHI sent to wrong recipient', 'Medium', 'Medium', 'Medium', 'Email reserved for scheduling only; clinical via portal; recipient confirmation for any identifying info'],
    ['Telehealth', 'Session interception / unauthorized join', 'Low', 'High', 'Medium', 'HIPAA-compliant platform (SimplePractice video or Doxy); unique meeting links; waiting room on'],
    ['Mobile devices', 'Lost or stolen phone containing PHI', 'Low', 'High', 'Medium', 'Phone passcode; Face ID; Find My with Remote Wipe; no PHI stored locally outside encrypted apps'],
    ['Backups', 'Loss of records', 'Low', 'High', 'Medium', 'SimplePractice hosted records; encrypted Time Machine local backup; offsite encrypted copy'],
    ['Physical records', 'Lost or improperly disposed paper', 'Low', 'Medium', 'Low', 'Minimal paper use; locked drawer; cross-cut shredding for disposal'],
    ['Vendors / BAAs', 'BAA gap with a covered vendor', 'Medium', 'High', 'High', 'BAA log; review before onboarding any new tool; annual BAA audit'],
    ['Breach detection', 'Delay in noticing a breach', 'Low', 'High', 'Medium', 'Monthly access log review; alerting on SimplePractice; Incident & Breach Response Plan'],
    ['Training', 'Stale HIPAA / security knowledge', 'Medium', 'Medium', 'Medium', 'Annual HIPAA refresher; periodic phishing self-tests'],
  ];

  return [
    h1('HIPAA Security Risk Assessment'),
    p([
      new TextRun({ text: 'Covered entity: ', bold: true }),
      new TextRun(C.identity.legal_entity),
    ]),
    p([
      new TextRun({ text: 'Assessment date: ', bold: true }),
      new TextRun('April 17, 2026 (Revised December 15, 2026)'),
    ]),
    p([
      new TextRun({ text: 'Next review: ', bold: true }),
      new TextRun('Annually, or upon any material change in environment, staff, or vendors.'),
    ]),

    h2('1. Scope'),
    p('This assessment covers administrative, physical, and technical safeguards for all electronic and physical Protected Health Information (PHI) created, received, maintained, or transmitted by the Practice. The Practice is a solo LCSW telehealth practice (adults, PA and CA). There are no workforce members other than the owner at the time of this assessment.'),

    h2('2. Methodology'),
    p('Assets, data flows, and third-party vendors were inventoried. Potential threats and vulnerabilities were identified and rated on a Low / Medium / High scale for likelihood and impact. Existing controls were documented, and remediation items were added to the practice tracker.'),

    h2('3. Data flows (summary)'),
    bullet(`Client intake: enquiries come by phone (${C.contact.phone}, Google Workspace Voice) or email (${C.contact.email}, Google Workspace), both under the Google Workspace BAA. No client information is held anywhere else until the EHR is set up (SimplePractice, BAA to be signed before the first client).`),
    bullet('Sessions: SimplePractice telehealth only (no in-person sessions). Notes recorded in SimplePractice EHR.'),
    bullet('Billing: SimplePractice; insurance claims, and statements for self-pay clients delivered via secure portal.'),
    bullet('Support: HIPAA-compliant platforms only. No PHI over SMS, personal email, or consumer chat apps.'),

    h2('4. Risk register'),
    new Table({
      width: { size: CONTENT_WIDTH, type: WidthType.DXA },
      columnWidths: [1400, 2400, 1000, 1000, 1160, 2400],
      rows: [headerRow, ...rows.map(r => rankRow(...r))],
    }),

    spacer(),
    h2('5. Remediation plan'),
    num('Password manager in use (replaced 1Password, December 2026). Before the first client session, finish moving every practice login into it and confirm MFA is on for every account holding PHI.'),
    num('Remediated December 1, 2026: FileVault confirmed enabled on the practice Mac; recovery key escrowed in the password manager.'),
    num('Execute SimplePractice Business Associate Agreement (BAA) before go-live.'),
    // Open items are kept out of this public file (practice_constants.private.json).
    ...C.requirePrivate('risk_assessment_open_items').map(t => num(t)),
    num('Publish Incident & Breach Response Plan and rehearse tabletop by July 15, 2026.'),
    num('Schedule annual HIPAA refresher and risk assessment review for April 2027.'),

    h2('6. Approval'),
    ...signatureBlock(`Privacy / Security Officer (${C.identity.clinician_with_credentials})`),
  ];
}

// ---------- 5) Incident & Breach Response Plan ----------
function irpChildren() {
  return [
    h1('Incident & Breach Response Plan'),
    p(C.identity.legal_entity),
    p([
      new TextRun({ text: 'Version 1.0 — effective ', bold: true }),
      new TextRun('August 1, 2026. Reviewed annually.'),
    ]),

    h2('1. Purpose'),
    p('This Plan describes how the Practice detects, contains, investigates, documents, and reports security incidents and breaches of Protected Health Information (PHI) in compliance with the HIPAA Security Rule, the HIPAA Breach Notification Rule, and applicable state laws.'),

    h2('2. Definitions'),
    bullet('Security incident: any attempted or successful unauthorized access, use, disclosure, modification, or destruction of information, or interference with system operations.'),
    bullet('Breach: an acquisition, access, use, or disclosure of PHI in a manner not permitted by the Privacy Rule that compromises the security or privacy of the PHI, unless demonstrated by a low probability of compromise following a documented risk assessment.'),

    h2('3. Roles'),
    bullet(`Privacy Officer and Security Officer: ${C.identity.clinician_with_credentials}.`),
    bullet('Legal counsel: to be identified and on retainer before practice go-live.'),
    bullet('Business Associates: any vendor handling PHI (e.g., SimplePractice) — contact information maintained in vendor register.'),

    h2('4. Detection'),
    p('Possible signs of an incident include: unexpected SimplePractice login alerts, portal or email account lockouts, lost or stolen devices, unusual document access, client reports of suspicious communications, malware warnings, or failed backup alerts.'),

    h2('5. Response procedure'),
    h3('Step 1 — Contain (within 1 hour of detection)'),
    bullet('Isolate the affected device (airplane mode, disconnect from network).'),
    bullet('Rotate credentials for any account involved (password manager).'),
    bullet('If a device is lost or stolen, trigger Find My > Mark as Lost > Remote Wipe.'),

    h3('Step 2 — Assess (within 24 hours)'),
    bullet('Document what happened, when, and what PHI was potentially involved.'),
    bullet('Identify the data elements affected (names, DOBs, diagnoses, session content, etc.).'),
    bullet('Conduct a four-factor breach risk assessment: (a) nature and extent of PHI; (b) unauthorized person who used the PHI or to whom disclosed; (c) whether PHI was actually acquired or viewed; (d) extent to which risk has been mitigated.'),

    h3('Step 3 — Decide (within 72 hours)'),
    bullet('Using the assessment, decide if the event meets the legal definition of a breach.'),
    bullet('Consult legal counsel before finalizing any breach determination.'),
    bullet('Log the decision and rationale in the Incident Register, regardless of outcome.'),

    h3('Step 4 — Notify (per HIPAA timeline)'),
    bullet('Affected individuals: written notice without unreasonable delay, no later than 60 calendar days after discovery. Notice includes: what happened, the PHI involved, steps individuals should take, what the Practice is doing, contact information.'),
    bullet('HHS Office for Civil Rights: if breach affects fewer than 500 individuals, report annually via the OCR portal; if 500 or more, report within 60 days of discovery.'),
    bullet('Media: if breach affects 500 or more individuals in a single state/jurisdiction, notify prominent media outlets in the region within 60 days of discovery.'),
    bullet(`State notification: follow applicable state laws in ${STATE_ABBRS}.`),

    h3('Step 5 — Remediate and learn'),
    bullet('Apply technical or procedural fixes (e.g., new vendor, new policy, targeted training).'),
    bullet('Update the Risk Assessment and this Plan to reflect lessons learned.'),
    bullet('Record the incident and remediation in the Incident Register.'),

    h2('6. Contact tree'),
    bullet(`Privacy/Security Officer: ${C.identity.clinician_with_credentials} — ${PRIVACY_EMAIL} / ${C.contact.phone}.`),
    bullet('SimplePractice support and breach line: per current BAA contact sheet.'),
    bullet('Legal counsel: [to be added before go-live].'),
    bullet('Cyber liability carrier: [to be added before go-live].'),

    h2('7. Tabletop exercise'),
    p('The Privacy Officer will run at least one tabletop exercise per year, walking through a simulated incident against this Plan. The first exercise is scheduled for July 15, 2026. Outcomes and any updates to the Plan are logged.'),

    h2('8. Incident register (template)'),
    new Table({
      width: { size: CONTENT_WIDTH, type: WidthType.DXA },
      columnWidths: [1400, 3200, 1600, 1600, 1560],
      rows: [
        new TableRow({ children: ['Date', 'Description', 'Classification', 'Notifications', 'Resolution'].map((t, i) => new TableCell({
          borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } },
          width: { size: [1400, 3200, 1600, 1600, 1560][i], type: WidthType.DXA },
          shading: { fill: '7A8B6F', type: ShadingType.CLEAR },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [new Paragraph({ children: [new TextRun({ text: t, bold: true, color: 'FFFFFF' })] })],
        })) }),
        ...Array.from({ length: 3 }, () => new TableRow({ children: ['', '', '', '', ''].map((_, i) => new TableCell({
          borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } },
          width: { size: [1400, 3200, 1600, 1600, 1560][i], type: WidthType.DXA },
          margins: { top: 120, bottom: 120, left: 120, right: 120 },
          children: [new Paragraph({ children: [new TextRun('')] })],
        })) })),
      ],
    }),

    spacer(),
    hr(),
    ...signatureBlock('Privacy Officer'),
  ];
}

// ---------- 6) Telehealth Consent ----------
function telehealthChildren() {
  const preSessionTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [4680, 4680],
    rows: [
      'Client full legal name',
      'Date of birth',
      'Primary state of residence',
      'Address for typical telehealth session',
      'Phone (used as backup if video fails)',
      'Local emergency contact — name',
      'Local emergency contact — relationship',
      'Local emergency contact — phone',
      'Nearest emergency department — name',
      'Nearest emergency department — phone',
    ].map(label => new TableRow({ children: [
      new TableCell({
        borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } },
        width: { size: 4680, type: WidthType.DXA },
        shading: { fill: 'F2EEE6', type: ShadingType.CLEAR },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: [new Paragraph({ children: [new TextRun({ text: label, bold: true })] })],
      }),
      new TableCell({
        borders: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }, right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } },
        width: { size: 4680, type: WidthType.DXA },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: [new Paragraph({ children: [new TextRun('')] })],
      }),
    ] })),
  });

  return [
    h1('Telehealth Informed Consent'),
    p(C.identity.legal_entity),
    p([
      new TextRun({ text: 'Version 1.2 — revised ', bold: true }),
      new TextRun('December 22, 2026 (emergency contact, and limits of confidentiality). Reviewed annually.'),
    ]),
    p(`This document describes how telehealth services are delivered by ${C.identity.legal_entity} and asks for your written consent before we begin. Read it alongside the Informed Consent for Psychotherapy and the Notice of Privacy Practices. Where this document and the Informed Consent for Psychotherapy address the same topic, both apply; the more specific requirement controls.`),

    h2('1. What telehealth is'),
    p('"Telehealth" means the delivery of health-related services through real-time, two-way audio and video technology, when you and I are in different physical locations. In this practice, telehealth is provided through a HIPAA-compliant video platform (currently SimplePractice) that you reach from a secure link sent to your client portal.'),
    p(`${TELEHEALTH_ONLY} ${DO_NOT_VISIT}`, { bold: true }),

    h2('2. Provider, credentials, and licensure'),
    p('Telehealth services in this practice are provided by:'),
    bullet(C.identity.clinician_with_credentials),
    bullet(`NPI ${C.registry.npi}`),
    ...C.licenses.map(l => bullet(`${l.state} ${l.profession} ${l.number}`)),
    p('I can provide telehealth only when you are physically located within a state where I hold an active license at the time of the session. It is my responsibility to verify that I am authorized to practice in your location for each session.'),

    h2('3. Your physical location at each session'),
    p('At the start of every session, you will confirm your physical location (state and the address you are at). You agree to:'),
    bullet('Tell me at the start of each session where you are physically located.'),
    bullet('Notify me before a session if your location has changed since the last session.'),
    bullet('Notify me if you plan to travel, even briefly, to a state or country where I am not licensed, so we can plan for that period together.'),
    bullet('Be in a stationary, private location during session — not in transit, not in a moving vehicle, not in a public place where the session can be overheard or seen.'),

    h2('4. Technology used'),
    p('The practice uses SimplePractice telehealth, which:'),
    bullet('Uses encryption that meets HIPAA technical safeguards.'),
    bullet('Is covered by a Business Associate Agreement (BAA) between SimplePractice and the practice.'),
    bullet('Does not record sessions; recording is never enabled by either party.'),
    p('If a different platform is needed for any reason, I will tell you in advance and confirm that the platform meets the same standards.'),

    h2('5. Equipment and environment'),
    p('To make telehealth work clinically and safely, you agree to:'),
    bullet('Use a device with a working camera, microphone, and reliable internet.'),
    bullet('Use a private, quiet space where others cannot overhear.'),
    bullet('Keep the camera positioned so I can see your face clearly.'),
    bullet('Tell me if anyone else is present in the room or within earshot.'),
    bullet('Use the device on a private, password-protected network where possible (avoid open public Wi-Fi for sessions).'),

    h2('6. Benefits of telehealth'),
    p('Telehealth removes geographic barriers, reduces travel time, and allows continuity of care when in-person meetings are not practical. For many clients, video sessions are clinically equivalent to in-person therapy and support more consistent attendance.'),

    h2('7. Risks and limitations'),
    p('Telehealth is not equivalent to in-person care in every respect. Specific risks include:'),
    bullet('Technology failures (lost internet, software crashes, audio or video issues) interrupting a session.'),
    bullet('Reduced clinical information compared with in-person sessions (less body language, no shared physical space).'),
    bullet('Privacy risks if your environment is not secure (others overhearing, devices recording without your knowledge, account compromise on your end).'),
    bullet('A slower or less effective response to a behavioral emergency than in-person care would allow.'),
    bullet('The possibility that telehealth turns out not to be clinically appropriate for your needs. This practice does not offer in-person sessions, so in that case I will help you find a local in-person clinician.'),

    h2('8. When telehealth may not be appropriate'),
    p('Telehealth is generally not appropriate as the primary modality when:'),
    bullet('Active suicidal or homicidal ideation with plan or intent is present.'),
    bullet('Severe substance use, eating disorder, or psychotic symptoms require a higher level of monitoring.'),
    bullet('You do not have reliable, private access to suitable technology.'),
    bullet('In-person assessment is required by clinical judgment or applicable law.'),
    p('If, in my clinical judgment, telehealth is no longer appropriate for your care, I will discuss alternatives with you, which may include referral to a local in-person clinician or a higher level of care.'),

    h2('9. Confidentiality and recording'),
    p('The confidentiality protections that apply to in-person sessions apply to telehealth sessions, including the limits described in the Informed Consent for Psychotherapy (mandatory reporting, serious risk of harm to you or someone else, serious threats to harm others, court order, and similar). In addition:'),
    bullet('I will not record audio or video of any session.'),
    bullet('You agree not to record audio or video of sessions, take screenshots, or share session content without my written consent.'),
    bullet('If I learn that recording has occurred without consent, we will discuss next steps and I may decline to continue telehealth.'),
    bullet('Brief written notes ("progress notes") are kept in your record as they would be after an in-person session.'),

    h2('10. Emergency procedures'),
    p('Before our first telehealth session, you will provide:'),
    bullet('Your physical address for that session.'),
    bullet('The name and phone number of an emergency contact who is local to your physical location.'),
    bullet('The name and phone number of the nearest emergency department to your physical location.'),
    p('If a behavioral emergency arises during or between sessions:'),
    bullet('Call or text 988 (Suicide and Crisis Lifeline) or 911.'),
    bullet('Go to the nearest emergency department.'),
    bullet(`Between sessions, you can also call me at ${C.contact.phone} at any time. If I do not pick up, I will call you back within 60 minutes. Do not wait for a call back if anyone is in immediate danger.`),
    bullet('Follow the crisis plan we complete at your first session.'),
    bullet('If clinically indicated and consistent with my legal duties, I may contact your designated emergency contact, local emergency services, the police, or a person at risk.'),
    p('If we lose connection during a session, I will attempt to reconnect by phone for at least 15 minutes. If I cannot reach you and I am concerned for your safety, I may contact your designated emergency contact or local emergency services.'),

    h2('11. Backup plan for technology problems'),
    p('If video fails during a session, we will:'),
    bullet('Attempt to restore the video connection.'),
    bullet('If that fails, continue the remainder of the session by phone using the number you provided.'),
    bullet('Confirm next steps together and, if the session cannot reasonably be completed, reschedule at no charge.'),

    h2('12. Fees and billing for telehealth'),
    p(`All sessions in this practice are telehealth sessions. The listed rate is ${FEE_50} per 50-minute session. ${C.insuranceSentence} ${C.costShareSentence} Claims use place of service code 10 (telehealth provided in the patient's home) or 02 (telehealth other than the patient's home).`),
    p(C.selfPaySentence),

    h2('13. Cancellation, no-show, and lateness'),
    p(`The cancellation policy in the Informed Consent for Psychotherapy applies equally to telehealth: at least ${C.billing.late_cancel_hours} hours' notice is required to cancel or reschedule without charge. ${C.missedSessionSentence}`),

    h2('14. Right to withdraw consent'),
    p('You may withdraw consent for telehealth at any time, in writing or verbally. Because this practice offers telehealth only, withdrawing consent ends sessions with this practice; I will help you find a local in-person clinician. Withdrawal applies to future sessions and does not change anything about care already provided.'),

    h2('15. Acknowledgment'),
    p('By signing below, I acknowledge that:'),
    bullet('I have read this Telehealth Informed Consent and had the opportunity to ask questions.'),
    bullet('I understand the benefits, risks, and limitations of telehealth.'),
    bullet('I agree to the terms above, including providing my physical location at each session and the emergency contact information requested.'),
    bullet(`I consent to receive psychotherapy services via telehealth from ${C.identity.clinician_with_credentials}.`),

    spacer(),
    h2('Pre-session information'),
    preSessionTable,

    spacer(),
    hr(),
    h2('Signatures'),
    ...signatureBlock('Client signature'),
    ...signatureBlock('Printed name'),
    ...signatureBlock(`Clinician (${C.identity.clinician_with_credentials})`),
  ];
}

// ---------- run ----------
(async () => {
  await writeDoc('Informed_Consent.docx', buildDoc('Informed Consent', consentChildren()));
  await writeDoc('Notice_of_Privacy_Practices.docx', buildDoc('Notice of Privacy Practices', nppChildren()));
  await writeDoc('Good_Faith_Estimate.docx', buildDoc('Good Faith Estimate', gfeChildren()));
  await writeDoc('HIPAA_Security_Risk_Assessment.docx', buildDoc('HIPAA Security Risk Assessment', riskChildren()));
  await writeDoc('Incident_and_Breach_Response_Plan.docx', buildDoc('Incident & Breach Response Plan', irpChildren()));
  await writeDoc('Telehealth_Consent.docx', buildDoc('Telehealth Consent', telehealthChildren()));
})();
