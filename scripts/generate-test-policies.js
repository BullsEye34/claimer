// Generates realistic insurance policy documents as PDFs.
// Run: node scripts/generate-test-policies.js
// Output: test-documents/policy_*.pdf

const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "../test-documents");

// ─── Helpers ─────────────────────────────────────────────────────────────────

function newDoc() {
  return new PDFDocument({ margin: 50, size: "A4" });
}

function policyHeader(doc, policyType, policyNo, insurer = "APEX INSURANCE GROUP") {
  doc.rect(0, 0, doc.page.width, 80).fill("#0f172a");
  doc.fillColor("#ffffff").fontSize(17).font("Helvetica-Bold").text(insurer, 50, 20);
  doc.fontSize(8).font("Helvetica").text("Policy Services  |  policy@apexinsurance.example.com  |  1-800-APEX-POL", 50, 44);
  doc.rect(0, 80, doc.page.width, 34).fill("#1e40af");
  doc.fillColor("#ffffff").fontSize(12).font("Helvetica-Bold").text(policyType, 50, 90);
  doc.fontSize(8).font("Helvetica").text(`Policy No: ${policyNo}`, doc.page.width - 200, 90);
  doc.fillColor("#000000").moveDown(4);
}

function section(doc, title) {
  doc.moveDown(0.6);
  const y = doc.y;
  doc.rect(50, y, doc.page.width - 100, 20).fill("#f1f5f9");
  doc.fillColor("#1e293b").fontSize(8.5).font("Helvetica-Bold")
    .text(title.toUpperCase(), 58, y + 6);
  doc.fillColor("#000000").moveDown(1.2);
}

function kv(doc, label, value) {
  const y = doc.y;
  doc.fontSize(7.5).font("Helvetica-Bold").fillColor("#64748b").text(label, 50, y);
  doc.fontSize(10).font("Helvetica").fillColor("#0f172a").text(value, 50, y + 10, { width: doc.page.width - 100 });
  doc.moveDown(1.8);
}

function twoCol(doc, pairs) {
  const y = doc.y;
  const w = (doc.page.width - 100) / 2;
  pairs.forEach(([label, value], i) => {
    const x = 50 + i * w;
    doc.fontSize(7.5).font("Helvetica-Bold").fillColor("#64748b").text(label, x, y);
    doc.fontSize(10).font("Helvetica").fillColor("#0f172a").text(value, x, y + 10, { width: w - 10 });
  });
  doc.moveDown(2.5);
}

function coverageTable(doc, rows) {
  let y = doc.y;
  const colW = (doc.page.width - 100) / 3;
  // Header
  doc.rect(50, y, doc.page.width - 100, 18).fill("#e2e8f0");
  doc.fontSize(8).font("Helvetica-Bold").fillColor("#334155")
    .text("Coverage", 58, y + 5)
    .text("Limit", 50 + colW, y + 5)
    .text("Deductible", 50 + colW * 2, y + 5);
  y += 20;
  rows.forEach(([cov, limit, ded], i) => {
    if (i % 2 === 0) doc.rect(50, y, doc.page.width - 100, 16).fill("#f8fafc");
    doc.fontSize(9).font("Helvetica").fillColor("#0f172a")
      .text(cov, 58, y + 3, { width: colW - 10 })
      .text(limit, 50 + colW, y + 3, { width: colW - 10 })
      .text(ded, 50 + colW * 2, y + 3, { width: colW - 10 });
    y += 17;
  });
  doc.y = y + 6;
}

function requiredDocsBox(doc, title, items) {
  doc.moveDown(0.3);
  const startY = doc.y;
  doc.rect(50, startY, doc.page.width - 100, 22).fill("#fef3c7");
  doc.fontSize(9).font("Helvetica-Bold").fillColor("#92400e")
    .text(`⚠  ${title}`, 58, startY + 7);
  doc.moveDown(1.5);
  items.forEach((item) => {
    doc.fontSize(9).font("Helvetica").fillColor("#78350f")
      .text(`• ${item}`, 62, doc.y, { width: doc.page.width - 120 })
      .moveDown(0.4);
  });
  doc.moveDown(0.3);
}

function exclusionsList(doc, items) {
  items.forEach((item) => {
    doc.fontSize(9).font("Helvetica").fillColor("#374151")
      .text(`✗  ${item}`, 58, doc.y, { width: doc.page.width - 120 })
      .moveDown(0.4);
  });
}

function policyFooter(doc, holder, effective, expiry) {
  doc.moveDown(1.5);
  doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#cbd5e1").lineWidth(0.5).stroke();
  doc.moveDown(0.5);
  doc.fontSize(8).font("Helvetica").fillColor("#64748b")
    .text(`Policyholder: ${holder}   |   Effective: ${effective}   |   Expiry: ${expiry}   |   This is a summary document only. Full terms apply.`, 50, doc.y, { width: doc.page.width - 100, align: "center" });
}

function save(doc, filename) {
  const out = path.join(OUT, filename);
  doc.pipe(fs.createWriteStream(out));
  doc.end();
  console.log(`  ✓  ${filename}`);
}

// ─── Policy 1: Auto — Marcus Hartwell ────────────────────────────────────────
// Key trap: hit-and-run REQUIRES police report filed within 24 hours
// Scenario: "My parked car was hit and the driver fled the scene"
function makeAutoPolicy() {
  const doc = newDoc();
  policyHeader(doc, "PERSONAL AUTOMOBILE INSURANCE POLICY", "APX-AUTO-882244");

  section(doc, "Policyholder Information");
  twoCol(doc, [["Full Name", "Marcus R. Hartwell"], ["Date of Birth", "11 September 1984"]]);
  twoCol(doc, [["Email", "m.hartwell@email.example"], ["Phone", "(617) 555-0192"]]);
  twoCol(doc, [["Effective Date", "1 January 2025"], ["Expiry Date", "31 December 2025"]]);

  section(doc, "Insured Vehicle");
  twoCol(doc, [["Year / Make / Model", "2022 Toyota Camry SE"], ["VIN", "4T1G11AK0NU712345"]]);
  twoCol(doc, [["License Plate", "MA-8814RH"], ["Garaging Address", "142 Beacon St, Boston, MA 02116"]]);

  section(doc, "Coverage Summary");
  coverageTable(doc, [
    ["Bodily Injury Liability", "$100,000 / $300,000 per occurrence", "None"],
    ["Property Damage Liability", "$50,000 per occurrence", "None"],
    ["Collision", "Actual Cash Value", "$500"],
    ["Comprehensive", "Actual Cash Value", "$250"],
    ["Uninsured Motorist", "$100,000 / $300,000", "$250"],
    ["Medical Payments", "$5,000 per person", "None"],
    ["Rental Reimbursement", "$40/day, max 30 days", "N/A"],
  ]);

  section(doc, "Claims Documentation Requirements");
  doc.fontSize(9).font("Helvetica").fillColor("#374151")
    .text("All claims must be reported within 7 days of the incident. The following documentation is required depending on the type of claim:", 50, doc.y, { width: doc.page.width - 100 })
    .moveDown(0.6);

  requiredDocsBox(doc, "Required for ALL Collision & Comprehensive Claims", [
    "Completed First Notice of Loss form (available at apexinsurance.example.com/forms)",
    "Photographs of all vehicle damage (minimum 8 photos from different angles)",
    "Written repair estimate from a licensed body shop",
  ]);

  requiredDocsBox(doc, "Additional Requirements — Hit-and-Run or Unattended Vehicle Damage", [
    "Official police report (filed within 24 hours of the incident) — claim CANNOT be processed without this",
    "Written statement describing exact location, time, and circumstances of the incident",
    "Any witness names and contact details, if available",
    "For claims exceeding $2,000: minimum THREE written repair estimates required",
  ]);

  section(doc, "Exclusions");
  exclusionsList(doc, [
    "Intentional damage or acts committed by the policyholder",
    "Racing or use on a closed course",
    "Mechanical breakdown or wear and tear",
    "Damage caused while vehicle is used for commercial hire (Uber, Lyft, delivery) without commercial endorsement",
    "Flood or earthquake damage without Comprehensive endorsement",
  ]);

  policyFooter(doc, "Marcus R. Hartwell", "01 Jan 2025", "31 Dec 2025");
  save(doc, "policy_01_auto_hartwell.pdf");
}

// ─── Policy 2: Health — Sofia Reyes ──────────────────────────────────────────
// Key trap: ER visits need itemized bill; surgeries over $5k need prior-auth (waived for emergency)
// Scenario: "I had an emergency appendectomy, 2-night hospital stay, total ~$22,000"
function makeHealthPolicy() {
  const doc = newDoc();
  policyHeader(doc, "COMPREHENSIVE HEALTH INSURANCE POLICY", "APX-HLT-556712");

  section(doc, "Member Information");
  twoCol(doc, [["Member Name", "Sofia E. Reyes"], ["Member ID", "APX-M-77412"]]);
  twoCol(doc, [["Date of Birth", "22 March 1990"], ["Plan Type", "PPO Silver — Individual"]]);
  twoCol(doc, [["Email", "s.reyes@email.example"], ["Phone", "(305) 555-0774"]]);
  twoCol(doc, [["Effective Date", "1 January 2025"], ["Group / Employer", "Self-Employed"]]);

  section(doc, "Benefits Summary");
  coverageTable(doc, [
    ["Annual Deductible", "$1,500 individual", "Must be met first"],
    ["Out-of-Pocket Maximum", "$5,000 individual / year", "—"],
    ["Primary Care Visit", "$30 copay (after deductible)", "—"],
    ["Specialist Visit", "$60 copay (after deductible)", "—"],
    ["Emergency Room", "20% coinsurance after deductible", "$150 copay waived if admitted"],
    ["Inpatient Hospitalization", "20% coinsurance after deductible", "Pre-auth required (see below)"],
    ["Outpatient Surgery", "20% coinsurance after deductible", "Pre-auth required (see below)"],
    ["Prescription (Formulary)", "Tier 1: $15 / Tier 2: $40 / Tier 3: $75", "—"],
  ]);

  section(doc, "Claims Documentation Requirements");
  doc.fontSize(9).font("Helvetica").fillColor("#374151")
    .text("Claims must be submitted within 90 days of the date of service. Out-of-network claims require additional documentation.", 50, doc.y, { width: doc.page.width - 100 })
    .moveDown(0.6);

  requiredDocsBox(doc, "Required for Emergency Room & Hospitalization Claims", [
    "Itemized hospital bill listing each service, procedure code (CPT/ICD-10), and charge",
    "Explanation of Benefits (EOB) from any other insurer if dual coverage applies",
    "Attending physician's discharge summary and treatment notes",
    "Anesthesiologist invoice (if applicable) — must be submitted separately",
  ]);

  requiredDocsBox(doc, "Additional Requirements — Surgical Procedures (Claims over $5,000)", [
    "Prior Authorization Reference Number (waived for documented emergencies — ER physician must certify emergency status in writing)",
    "Operative report from the performing surgeon",
    "Pathology or laboratory report if tissue was removed or tested",
    "Post-operative follow-up records (if submitted within 30 days of surgery)",
  ]);

  section(doc, "Exclusions");
  exclusionsList(doc, [
    "Cosmetic procedures not medically necessary",
    "Experimental treatments not approved by the FDA",
    "Dental or vision care (separate policies available)",
    "Self-inflicted injuries",
    "Services received outside the network without prior authorization (except emergencies)",
  ]);

  policyFooter(doc, "Sofia E. Reyes", "01 Jan 2025", "31 Dec 2025");
  save(doc, "policy_02_health_reyes.pdf");
}

// ─── Policy 3: Property/Home — James Chan ────────────────────────────────────
// Key trap: theft needs police report + proof of ownership for items over $500
// Scenario: "My apartment was broken into — laptop, camera, and watch stolen (~$6,500)"
function makePropertyPolicy() {
  const doc = newDoc();
  policyHeader(doc, "HOMEOWNER'S INSURANCE POLICY (HO-4 RENTERS)", "APX-HOM-119034");

  section(doc, "Policyholder Information");
  twoCol(doc, [["Full Name", "James K. Chan"], ["Policy Type", "HO-4 Renters / Contents"]]);
  twoCol(doc, [["Email", "james.chan@email.example"], ["Phone", "(415) 555-0331"]]);
  twoCol(doc, [["Insured Address", "Apt 4B, 88 Valencia St, San Francisco, CA 94103"], ["", ""]]);
  twoCol(doc, [["Effective Date", "15 March 2025"], ["Expiry Date", "14 March 2026"]]);

  section(doc, "Coverage Summary");
  coverageTable(doc, [
    ["Personal Property (Contents)", "$40,000 replacement cost", "$1,000"],
    ["Loss of Use / Additional Living Expenses", "$8,000 per occurrence", "—"],
    ["Personal Liability", "$100,000 per occurrence", "None"],
    ["Medical Payments to Others", "$1,000 per person", "None"],
    ["Scheduled Personal Articles", "See endorsement schedule", "None"],
    ["Electronics Floater", "$5,000 aggregate (sublimit)", "$250"],
    ["Jewellery & Watches Floater", "$3,000 aggregate (sublimit)", "$250"],
  ]);

  section(doc, "Claims Documentation Requirements");
  doc.fontSize(9).font("Helvetica").fillColor("#374151")
    .text("All claims must be reported within 14 days of discovery of loss. Failure to report promptly may result in denial.", 50, doc.y, { width: doc.page.width - 100 })
    .moveDown(0.6);

  requiredDocsBox(doc, "Required for ALL Personal Property Claims", [
    "Completed Property Loss Statement (Form APX-PLS-3) — available at apexinsurance.example.com/forms",
    "Photographs of the loss site and any visible evidence of entry or damage",
    "Itemized list of all lost or damaged items with estimated replacement cost for each",
  ]);

  requiredDocsBox(doc, "Additional Requirements — Theft or Burglary Claims", [
    "Official police report filed within 48 hours of discovery — claim CANNOT proceed without this",
    "For any single item valued over $500: original receipt, credit card statement, or professional appraisal",
    "For electronics: serial numbers must be provided for each claimed item",
    "For jewellery or watches: gemological appraisal certificate dated within 3 years",
    "Security assessment report from building management if applicable (e.g. broken door lock, window)",
  ]);

  section(doc, "Exclusions");
  exclusionsList(doc, [
    "Cash, gift cards, or negotiable instruments (limit $200)",
    "Theft by a household member or invited guest",
    "Mysterious disappearance without evidence of theft",
    "Flood, earthquake, or sinkhole damage",
    "Business property or business equipment exceeding $2,500",
  ]);

  policyFooter(doc, "James K. Chan", "15 Mar 2025", "14 Mar 2026");
  save(doc, "policy_03_property_chan.pdf");
}

// ─── Policy 4: Travel — Amara Okonkwo ────────────────────────────────────────
// Key trap: trip cancellation needs airline/hotel official confirmation; medical needs treating physician records
// Scenario: "My outbound flight was cancelled due to weather, I missed a non-refundable hotel + rebooked at last minute"
function makeTravelPolicy() {
  const doc = newDoc();
  policyHeader(doc, "INTERNATIONAL TRAVEL INSURANCE POLICY", "APX-TRV-334891");

  section(doc, "Insured Traveller");
  twoCol(doc, [["Full Name", "Amara C. Okonkwo"], ["Date of Birth", "7 June 1995"]]);
  twoCol(doc, [["Email", "a.okonkwo@email.example"], ["Phone", "(202) 555-0985"]]);
  twoCol(doc, [["Trip Destination", "London, UK / Lagos, Nigeria"], ["Travel Period", "10 June 2025 – 28 June 2025"]]);
  twoCol(doc, [["Total Trip Cost", "$4,200.00"], ["Policy Premium", "$188.00"]]);

  section(doc, "Coverage Summary");
  coverageTable(doc, [
    ["Trip Cancellation", "100% of non-refundable trip cost", "None"],
    ["Trip Interruption", "150% of non-refundable trip cost", "None"],
    ["Travel Delay (>6 hours)", "$200/day, max $1,000", "6-hour threshold"],
    ["Emergency Medical", "$250,000 per incident", "$100 per incident"],
    ["Medical Evacuation", "$500,000 per incident", "None"],
    ["Baggage Loss / Damage", "$2,500 aggregate", "$250"],
    ["Baggage Delay (>12 hours)", "$300 for emergency purchases", "12-hour threshold"],
    ["Missed Connection (>3 hours)", "$500 per incident", "3-hour threshold"],
  ]);

  section(doc, "Claims Documentation Requirements");
  doc.fontSize(9).font("Helvetica").fillColor("#374151")
    .text("Claims must be filed within 30 days of the incident. All documentation must be in English or accompanied by a certified translation.", 50, doc.y, { width: doc.page.width - 100 })
    .moveDown(0.6);

  requiredDocsBox(doc, "Required for Trip Cancellation / Interruption / Delay Claims", [
    "Official written confirmation from airline or carrier stating cancellation reason, date, and flight details",
    "Original booking confirmations for all cancelled or forfeited reservations (flights, hotels, tours)",
    "Proof of non-refundable payment: credit card statements or receipts for each forfeited booking",
    "Receipts for any additional accommodation, meals, or transport incurred due to delay/cancellation",
    "For weather or strike-related claims: official statement from the carrier or news source confirming the disruption",
  ]);

  requiredDocsBox(doc, "Additional Requirements — Emergency Medical Claims", [
    "Medical records from treating physician or hospital including diagnosis and treatment plan",
    "Itemized invoice from the medical provider in local currency with USD conversion",
    "Proof of payment (credit card statement, receipt, or insurance coordination letter)",
    "Medical Evacuation: written recommendation from treating physician that evacuation was medically necessary",
  ]);

  section(doc, "Exclusions");
  exclusionsList(doc, [
    "Pre-existing conditions not disclosed at time of purchase (30-day look-back period)",
    "Cancellation due to change of mind or fear of travel",
    "Travel to countries under Level 4 travel advisory at time of purchase",
    "Losses covered by airline, hotel, or credit card benefits",
    "Adventure sports unless Adventure Sports Rider is purchased",
  ]);

  policyFooter(doc, "Amara C. Okonkwo", "10 Jun 2025", "28 Jun 2025");
  save(doc, "policy_04_travel_okonkwo.pdf");
}

// ─── Policy 5: Life — Kenji Nakamura (beneficiary: Yuki Nakamura) ────────────
// Key trap: requires certified death certificate AND attending physician statement
// Scenario: "My husband passed away suddenly. I am the primary beneficiary."
function makeLifePolicy() {
  const doc = newDoc();
  policyHeader(doc, "WHOLE LIFE INSURANCE POLICY", "APX-LIFE-227741");

  doc.rect(50, doc.y, doc.page.width - 100, 28).fill("#fef2f2").strokeColor("#fca5a5").lineWidth(0.5).stroke();
  doc.fontSize(9).font("Helvetica-Bold").fillColor("#991b1b")
    .text("SENSITIVE — Handle with care. Beneficiary confidentiality applies.", 60, doc.y - 20);
  doc.fillColor("#000000").moveDown(2);

  section(doc, "Insured Person");
  twoCol(doc, [["Full Name", "Kenji T. Nakamura"], ["Date of Birth", "14 February 1958"]]);
  twoCol(doc, [["Policy Number", "APX-LIFE-227741"], ["Issue Date", "1 March 2005"]]);
  twoCol(doc, [["Policy Face Value", "$250,000"], ["Policy Type", "Whole Life (participating)"]]);
  twoCol(doc, [["Premium", "$312/month"], ["Premium Status", "Paid to date"]]);

  section(doc, "Primary Beneficiary");
  twoCol(doc, [["Name", "Yuki M. Nakamura"], ["Relationship", "Spouse"]]);
  twoCol(doc, [["Date of Birth", "30 August 1961"], ["Email", "y.nakamura@email.example"]]);
  twoCol(doc, [["Address", "3310 Maple Ridge Dr, Portland, OR 97201"], ["Phone", "(503) 555-0612"]]);

  section(doc, "Benefit Schedule");
  coverageTable(doc, [
    ["Base Death Benefit", "$250,000", "—"],
    ["Accidental Death Rider", "$250,000 (double indemnity)", "Accidental death only"],
    ["Waiver of Premium Rider", "Included", "Total disability >6 months"],
    ["Cash Surrender Value (current)", "$74,200", "—"],
    ["Outstanding Policy Loans", "$0.00", "—"],
    ["Net Death Benefit Payable", "$250,000", "—"],
  ]);

  section(doc, "Death Benefit Claim Requirements");
  doc.fontSize(9).font("Helvetica").fillColor("#374151")
    .text("All death benefit claims must be submitted within 12 months of the insured's date of death. The following documentation is mandatory:", 50, doc.y, { width: doc.page.width - 100 })
    .moveDown(0.6);

  requiredDocsBox(doc, "Mandatory Documentation — ALL Death Benefit Claims", [
    "Certified death certificate issued by the county/state registrar (original or notarized copy) — REQUIRED before claim can be opened",
    "Completed Claimant's Statement form (APX Form L-7, available at apexinsurance.example.com/forms)",
    "Government-issued photo ID of the claimant/beneficiary",
    "Original policy document or declaration page",
  ]);

  requiredDocsBox(doc, "Additional Requirements — Cause of Death Determination", [
    "Attending physician's statement confirming cause, date, and manner of death (Form APX-L-8)",
    "For deaths within 2 years of policy issue: complete medical records for the 5 years preceding death (contestability period applies)",
    "For accidental death rider claims: police report or coroner's report confirming accidental manner of death",
    "Autopsy report, if conducted",
  ]);

  section(doc, "Exclusions");
  exclusionsList(doc, [
    "Death by suicide within 2 years of policy issue date",
    "Death during an act of war or declared conflict (active military duty)",
    "Misrepresentation of health status on original application (contestability period: first 2 years)",
    "Death resulting from participation in illegal activities",
  ]);

  policyFooter(doc, "Kenji T. Nakamura (insured) / Yuki M. Nakamura (beneficiary)", "01 Mar 2005", "Whole Life — No Expiry");
  save(doc, "policy_05_life_nakamura.pdf");
}

// ─── Run ──────────────────────────────────────────────────────────────────────
console.log("\nGenerating test policy documents…\n");
makeAutoPolicy();
makeHealthPolicy();
makePropertyPolicy();
makeTravelPolicy();
makeLifePolicy();
console.log("\nDone. Files saved to test-documents/\n");
console.log("Suggested test scenarios:");
console.log("  policy_01_auto_hartwell.pdf  →  'My parked car was hit overnight and the driver fled. The rear bumper is smashed.'");
console.log("  policy_02_health_reyes.pdf   →  'I had an emergency appendectomy last month, 2-night hospital stay, total bill ~$22,000.'");
console.log("  policy_03_property_chan.pdf  →  'My apartment was broken into while I was at work. Laptop, camera, and watch were stolen.'");
console.log("  policy_04_travel_okonkwo.pdf →  'My outbound flight was cancelled due to a storm. I missed my non-refundable hotel and had to book last-minute alternatives.'");
console.log("  policy_05_life_nakamura.pdf  →  'My husband Kenji passed away unexpectedly on March 15, 2025. I am the primary beneficiary.'");
