/*
 * notice_of_privacy_practices.js
 *
 * The one copy of the Notice of Privacy Practices (45 CFR 164.520).
 * build_docs.js prints it as compliance/Notice_of_Privacy_Practices.docx, with
 * the acknowledgment and signature added. build_website.js posts it at
 * /notice-of-privacy-practices (164.520(c)(3)(i)). Edit it here, change
 * EFFECTIVE_DATE, then rebuild both.
 */

const C = require('./practice_constants');

const EFFECTIVE_DATE = 'December 22, 2026';
const PRIVACY_EMAIL = `privacy@${C.contact.website}`;

const lead = text => ({ type: 'lead', text });
const h2 = text => ({ type: 'h2', text });
const p = text => ({ type: 'p', text });
const bullet = text => ({ type: 'bullet', text });

const NOTICE = [
  lead('THIS NOTICE DESCRIBES HOW MEDICAL INFORMATION ABOUT YOU MAY BE USED AND DISCLOSED AND HOW YOU CAN GET ACCESS TO THIS INFORMATION. PLEASE REVIEW IT CAREFULLY.'),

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
];

module.exports = { TITLE: 'Notice of Privacy Practices', EFFECTIVE_DATE, PRIVACY_EMAIL, NOTICE };
