// Generates realistic insurance claim test documents as PDFs.
// Run: node scripts/generate-test-docs.js
// Output: test-documents/*.pdf

const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "../test-documents");

// ─── Helpers ────────────────────────────────────────────────────────────────

function newDoc() {
  return new PDFDocument({ margin: 50, size: "A4" });
}

function header(doc, title, claimNo) {
  doc
    .rect(0, 0, doc.page.width, 80)
    .fill("#1a1a2e")
    .fillColor("#ffffff")
    .fontSize(18)
    .font("Helvetica-Bold")
    .text("APEX INSURANCE GROUP", 50, 22)
    .fontSize(9)
    .font("Helvetica")
    .text("Claims Processing Department  |  claims@apexinsurance.example.com  |  1-800-APEX-CLM", 50, 46)
    .fillColor("#000000");

  doc
    .rect(0, 80, doc.page.width, 36)
    .fill("#e8f0fe")
    .fillColor("#1a1a2e")
    .fontSize(13)
    .font("Helvetica-Bold")
    .text(title, 50, 91)
    .fontSize(9)
    .font("Helvetica")
    .text(`Claim No: ${claimNo}`, doc.page.width - 180, 91)
    .fillColor("#000000");

  doc.moveDown(4);
}

function sectionTitle(doc, text) {
  doc.moveDown(0.5);
  doc
    .rect(50, doc.y, doc.page.width - 100, 18)
    .fill("#f1f5f9")
    .fillColor("#374151")
    .fontSize(9)
    .font("Helvetica-Bold")
    .text(text.toUpperCase(), 58, doc.y - 14);
  doc.fillColor("#000000").moveDown(0.8);
}

function field(doc, label, value, x, y, w) {
  doc
    .fontSize(7.5)
    .font("Helvetica-Bold")
    .fillColor("#6b7280")
    .text(label, x, y)
    .font("Helvetica")
    .fillColor("#111827")
    .fontSize(10)
    .text(value, x, y + 10, { width: w });
}

function row(doc, pairs) {
  const y = doc.y;
  const colW = (doc.page.width - 100) / pairs.length;
  pairs.forEach(([label, value], i) => {
    field(doc, label, value, 50 + i * colW, y, colW - 10);
  });
  doc.moveDown(2.2);
}

function divider(doc) {
  doc.moveDown(0.3);
  doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor("#e5e7eb").lineWidth(0.5).stroke();
  doc.moveDown(0.6);
}

function signatureBlock(doc, name, date) {
  doc.moveDown(2);
  divider(doc);
  const y = doc.y;
  doc
    .fontSize(8)
    .font("Helvetica")
    .fillColor("#6b7280")
    .text("Claimant Signature", 50, y)
    .text("Date", 300, y);
  doc.moveDown(0.4);
  doc
    .fontSize(11)
    .font("Helvetica-BoldOblique")
    .fillColor("#1a1a2e")
    .text(name, 50, doc.y)
    .font("Helvetica")
    .fillColor("#374151")
    .fontSize(10)
    .text(date, 300, doc.y - 13);
  doc.moveDown(1.5);
  doc
    .fontSize(7)
    .fillColor("#9ca3af")
    .text(
      "By signing, I certify that the information provided is accurate and complete. False claims may result in criminal prosecution.",
      50,
      doc.y,
      { width: doc.page.width - 100 }
    );
}

function save(doc, filename) {
  const out = path.join(OUT, filename);
  doc.pipe(fs.createWriteStream(out));
  doc.end();
  console.log(`  ✓  ${filename}`);
}

// ─── Documents ───────────────────────────────────────────────────────────────

function makeAutoClaim() {
  const doc = newDoc();
  header(doc, "AUTOMOBILE CLAIM REPORT", "AUTO-2024-00847");

  sectionTitle(doc, "Policyholder Information");
  row(doc, [["Full Name", "Marcus J. Thornton"], ["Policy Number", "APX-AUTO-778821"], ["Date of Birth", "14 March 1985"]]);
  row(doc, [["Email", "m.thornton@email.example"], ["Phone", "(415) 555-0183"], ["Member Since", "January 2019"]]);

  divider(doc);
  sectionTitle(doc, "Vehicle Details");
  row(doc, [["Year / Make / Model", "2021 Honda Accord EX-L"], ["VIN", "1HGCV2F34MA012345"], ["License Plate", "7XYZ 924 (CA)"]]);
  row(doc, [["Color", "Lunar Silver Metallic"], ["Mileage at Incident", "38,412 miles"], ["Ownership", "Owned / Financed"]]);

  divider(doc);
  sectionTitle(doc, "Incident Details");
  row(doc, [["Date of Incident", "November 12, 2024"], ["Time", "Approx. 8:35 AM"], ["Location", "Highway 101 N, San Francisco, CA"]]);
  row(doc, [["Type of Loss", "Collision (Rear-end impact)"], ["Police Report #", "SFPD-2024-0112847"], ["Weather", "Clear / Dry"]]);

  doc
    .fontSize(8)
    .font("Helvetica-Bold")
    .fillColor("#6b7280")
    .text("INCIDENT DESCRIPTION", 50, doc.y)
    .moveDown(0.3)
    .font("Helvetica")
    .fillColor("#111827")
    .fontSize(10)
    .text(
      "I was travelling northbound on Highway 101 at approximately 55 mph during morning rush hour. Traffic slowed suddenly near the Cesar Chavez exit. A silver Toyota Camry (plate: 5ABC123) failed to brake in time and collided with the rear of my vehicle. The impact was significant — airbags did not deploy but the rear bumper, trunk lid, and exhaust system sustained visible damage. I exchanged information with the other driver (John D. Alvarez, (415) 555-9212) and a police report was filed on-scene. My vehicle was towed to AutoFix Collision Center in SoMa.",
      50,
      doc.y,
      { width: doc.page.width - 100 }
    )
    .moveDown(1.2);

  divider(doc);
  sectionTitle(doc, "Damage & Costs");
  row(doc, [["Repair Shop", "AutoFix Collision Center, San Francisco"], ["Estimate Date", "November 14, 2024"], ["Estimate #", "AFC-20241114-003"]]);
  row(doc, [
    ["Repair Estimate", "$3,850.00"],
    ["Rental Car (est. 7 days)", "$490.00"],
    ["Total Claimed Amount", "$4,340.00"],
  ]);

  doc
    .fontSize(9)
    .font("Helvetica")
    .fillColor("#374151")
    .text("Note: Repair estimate attached as supplemental exhibit (pages 2–3). Rental through Enterprise Rent-A-Car, confirmation #ENT-9028371.", 50, doc.y, {
      width: doc.page.width - 100,
    });

  signatureBlock(doc, "Marcus J. Thornton", "November 15, 2024");
  save(doc, "01_auto_claim_thornton.pdf");
}

function makeHealthClaim() {
  const doc = newDoc();
  header(doc, "MEDICAL EXPENSE CLAIM FORM", "HLT-2024-05591");

  sectionTitle(doc, "Member Information");
  row(doc, [["Full Name", "Priya Venkataraman"], ["Member ID", "APX-HLT-441209"], ["Group / Employer", "TechCorp Inc."]]);
  row(doc, [["Date of Birth", "02 July 1991"], ["Email", "p.venkataraman@techcorp.example"], ["Phone", "(512) 555-0274"]]);
  row(doc, [["Primary Care Physician", "Dr. Sarah Lin, MD"], ["Plan Type", "PPO Gold — Individual + Spouse"], ["Effective Date", "Jan 1, 2024"]]);

  divider(doc);
  sectionTitle(doc, "Provider & Treatment Information");
  row(doc, [["Provider Name", "Austin Regional Medical Center"], ["NPI Number", "1234567890"], ["Tax ID", "74-2345678"]]);
  row(doc, [["Date of Service", "October 29, 2024"], ["Place of Service", "Emergency Room"], ["Admission Type", "Unscheduled / Emergency"]]);
  row(doc, [["Primary Diagnosis", "Acute Appendicitis (ICD-10: K35.89)"], ["Procedure", "Laparoscopic Appendectomy (CPT: 44950)"], ["Attending Surgeon", "Dr. Carlos Reyes, MD"]]);

  divider(doc);
  sectionTitle(doc, "Itemised Charges");

  const items = [
    ["Emergency Room Facility Fee", "$2,400.00"],
    ["Surgical Procedure (Laparoscopic Appendectomy)", "$4,800.00"],
    ["Anaesthesiology", "$1,200.00"],
    ["Pathology — Tissue Analysis", "$380.00"],
    ["Post-op Recovery Room (4 hrs)", "$620.00"],
    ["Prescription Medications (in-hospital)", "$195.00"],
    ["Radiology — CT Abdomen/Pelvis with Contrast", "$950.00"],
  ];

  const startY = doc.y;
  doc.rect(50, startY, doc.page.width - 100, 18).fill("#f8fafc");
  doc.fontSize(8).font("Helvetica-Bold").fillColor("#374151")
    .text("Service Item", 58, startY + 5)
    .text("Amount", doc.page.width - 130, startY + 5);
  doc.fillColor("#000000");

  let rowY = startY + 22;
  let total = 0;
  items.forEach(([item, amt], i) => {
    if (i % 2 === 0) doc.rect(50, rowY, doc.page.width - 100, 16).fill("#f9fafb");
    doc.fontSize(9).font("Helvetica").fillColor("#111827")
      .text(item, 58, rowY + 3)
      .text(amt, doc.page.width - 130, rowY + 3);
    const val = parseFloat(amt.replace(/[$,]/g, ""));
    total += val;
    rowY += 17;
  });

  doc.rect(50, rowY, doc.page.width - 100, 20).fill("#1a1a2e");
  doc.fontSize(9).font("Helvetica-Bold").fillColor("#ffffff")
    .text("TOTAL BILLED", 58, rowY + 5)
    .text(`$${total.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, doc.page.width - 130, rowY + 5);
  doc.fillColor("#000000").moveDown(0.5);

  doc.y = rowY + 28;

  row(doc, [["Amount Paid by Member (ER copay)", "$250.00"], ["Amount Claimed from Insurer", "$10,295.00"], ["Prior Auth #", "AUTH-2024-APX-77821"]]);

  signatureBlock(doc, "Priya Venkataraman", "November 2, 2024");
  save(doc, "02_health_claim_venkataraman.pdf");
}

function makePropertyClaim() {
  const doc = newDoc();
  header(doc, "PROPERTY DAMAGE CLAIM", "PROP-2024-01123");

  sectionTitle(doc, "Policyholder Information");
  row(doc, [["Full Name", "Eleanor & David Hartmann"], ["Policy Number", "APX-HOM-556634"], ["Coverage Type", "HO-3 Comprehensive"]]);
  row(doc, [["Property Address", "2847 Magnolia Drive, Austin, TX 78704"], ["Phone", "(737) 555-0091"], ["Email", "dhartmann@email.example"]]);

  divider(doc);
  sectionTitle(doc, "Incident Information");
  row(doc, [["Date of Loss", "September 3, 2024"], ["Date Discovered", "September 3, 2024"], ["Cause of Loss", "Burst Pipe / Water Damage"]]);
  row(doc, [["Rooms Affected", "Kitchen, Dining Room, Basement"], ["Was property occupied?", "Yes"], ["Police / Fire Report?", "No — plumber report attached"]]);

  doc
    .fontSize(8).font("Helvetica-Bold").fillColor("#6b7280")
    .text("DESCRIPTION OF LOSS", 50, doc.y).moveDown(0.3)
    .font("Helvetica").fillColor("#111827").fontSize(10)
    .text(
      "A water supply line behind the kitchen refrigerator failed at approximately 2:00 AM. By the time we discovered the leak at 6:30 AM, water had saturated the kitchen subfloor, spread through the dining room hardwood flooring (approx. 420 sq ft), and seeped into the basement below. The basement sustained ceiling damage, ruined drywall (three walls), and destroyed stored personal property. A licensed plumber (River City Plumbing, invoice #RCP-2024-1103) was called the same morning and completed the pipe repair. A remediation company (DryTech Austin) installed dehumidifiers and air movers within 24 hours. Mould assessment is pending.",
      50, doc.y, { width: doc.page.width - 100 }
    ).moveDown(1.2);

  divider(doc);
  sectionTitle(doc, "Estimate of Damages");

  const items = [
    ["Emergency plumbing repair (pipe replacement)", "$875.00"],
    ["Water remediation & drying (DryTech Austin, 6 days)", "$3,200.00"],
    ["Kitchen subfloor replacement (180 sq ft)", "$2,700.00"],
    ["Hardwood floor replacement — dining room (420 sq ft)", "$6,300.00"],
    ["Basement ceiling drywall & paint (3 panels)", "$1,850.00"],
    ["Basement wall drywall replacement (3 walls)", "$3,100.00"],
    ["Personal property — destroyed (itemised list attached)", "$4,200.00"],
    ["Temporary accommodation (2 weeks)", "$2,800.00"],
    ["Mould inspection & treatment (estimate)", "$1,500.00"],
  ];

  let rowY = doc.y;
  doc.rect(50, rowY, doc.page.width - 100, 18).fill("#f8fafc");
  doc.fontSize(8).font("Helvetica-Bold").fillColor("#374151")
    .text("Item", 58, rowY + 5)
    .text("Estimate", doc.page.width - 120, rowY + 5);
  rowY += 22;
  let total = 0;
  items.forEach(([item, amt], i) => {
    if (i % 2 === 0) doc.rect(50, rowY, doc.page.width - 100, 16).fill("#f9fafb");
    doc.fontSize(8.5).font("Helvetica").fillColor("#111827")
      .text(item, 58, rowY + 3, { width: 340 })
      .text(amt, doc.page.width - 120, rowY + 3);
    total += parseFloat(amt.replace(/[$,]/g, ""));
    rowY += 17;
  });
  doc.rect(50, rowY, doc.page.width - 100, 20).fill("#1a1a2e");
  doc.fontSize(9).font("Helvetica-Bold").fillColor("#ffffff")
    .text("TOTAL CLAIMED", 58, rowY + 5)
    .text(`$${total.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, doc.page.width - 120, rowY + 5);
  doc.fillColor("#000000");
  doc.y = rowY + 30;

  row(doc, [["Deductible", "$1,000.00"], ["Net Claim (after deductible)", `$${(total - 1000).toLocaleString("en-US", { minimumFractionDigits: 2 })}`], ["Supporting Docs", "Plumber invoice, remediation report, photos"]]);

  signatureBlock(doc, "David Hartmann", "September 10, 2024");
  save(doc, "03_property_claim_hartmann.pdf");
}

function makeTravelClaim() {
  const doc = newDoc();
  header(doc, "TRAVEL INSURANCE CLAIM", "TRV-2024-00382");

  sectionTitle(doc, "Traveller Information");
  row(doc, [["Full Name", "Anya Kowalski"], ["Policy Number", "APX-TRV-209155"], ["Travel Plan", "International Comprehensive"]]);
  row(doc, [["Date of Birth", "19 November 1988"], ["Email", "a.kowalski@email.example"], ["Phone", "(312) 555-0442"]]);
  row(doc, [["Booked Through", "Expedia — Booking #EXP-77841209"], ["Travel Dates", "Oct 14 – Oct 28, 2024"], ["Destination", "Paris, France / Rome, Italy"]]);

  divider(doc);
  sectionTitle(doc, "Claim Details — Trip Interruption");
  row(doc, [["Reason for Claim", "Medical Emergency — Trip Interruption"], ["Date of Incident", "October 21, 2024"], ["Location of Incident", "Rome, Italy"]]);
  row(doc, [["Hospital / Clinic", "Ospedale Fatebenefratelli, Rome"], ["Diagnosis", "Fractured wrist (ICD-10: S52.509A)"], ["Duration of Treatment", "Emergency treatment + 2-day admission"]]);

  doc.fontSize(8).font("Helvetica-Bold").fillColor("#6b7280")
    .text("DESCRIPTION OF EVENTS", 50, doc.y).moveDown(0.3)
    .font("Helvetica").fillColor("#111827").fontSize(10)
    .text(
      "On the morning of October 21, while descending steps near the Trevi Fountain, I slipped on wet cobblestones and fell, fracturing my left wrist. I was taken by ambulance to Ospedale Fatebenefratelli where I received emergency treatment including X-rays, a closed reduction procedure, and a short-arm plaster cast. I was admitted overnight for observation due to swelling. As a result, I was unable to continue my trip and required assistance rescheduling my flights home for October 23 (two days early). All original tickets were non-refundable.",
      50, doc.y, { width: doc.page.width - 100 }
    ).moveDown(1.2);

  divider(doc);
  sectionTitle(doc, "Itemised Claim");
  const items = [
    ["Ambulance — emergency transport", "$280.00"],
    ["Emergency room facility & X-ray", "$620.00"],
    ["Fracture reduction procedure & cast", "$1,450.00"],
    ["Overnight hospital admission (1 night)", "$890.00"],
    ["Prescription medications (post-discharge)", "$85.00"],
    ["Non-refundable hotel nights (2 nights forfeited)", "$460.00"],
    ["Flight change fees + fare difference", "$740.00"],
    ["Medical repatriation assistance (SOS Assistance)", "$320.00"],
  ];
  let rowY = doc.y;
  doc.rect(50, rowY, doc.page.width - 100, 18).fill("#f8fafc");
  doc.fontSize(8).font("Helvetica-Bold").fillColor("#374151")
    .text("Item", 58, rowY + 5).text("Amount", doc.page.width - 120, rowY + 5);
  rowY += 22;
  let total = 0;
  items.forEach(([item, amt], i) => {
    if (i % 2 === 0) doc.rect(50, rowY, doc.page.width - 100, 16).fill("#f9fafb");
    doc.fontSize(8.5).font("Helvetica").fillColor("#111827")
      .text(item, 58, rowY + 3, { width: 340 }).text(amt, doc.page.width - 120, rowY + 3);
    total += parseFloat(amt.replace(/[$,]/g, ""));
    rowY += 17;
  });
  doc.rect(50, rowY, doc.page.width - 100, 20).fill("#1a1a2e");
  doc.fontSize(9).font("Helvetica-Bold").fillColor("#ffffff")
    .text("TOTAL CLAIMED", 58, rowY + 5)
    .text(`$${total.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, doc.page.width - 120, rowY + 5);
  doc.fillColor("#000000");
  doc.y = rowY + 30;
  row(doc, [["Supporting Docs", "Hospital discharge summary, flight receipts, hotel folio"], ["SOS Case #", "SOS-EMEA-2024-77231"], ["Currency", "All amounts converted to USD"]]);

  signatureBlock(doc, "Anya Kowalski", "November 1, 2024");
  save(doc, "04_travel_claim_kowalski.pdf");
}

// ─── Fraud scenario: repeat claimant, inflated amounts, vague descriptions ──

function makeFraudulentClaim1() {
  const doc = newDoc();
  header(doc, "AUTOMOBILE CLAIM REPORT", "AUTO-2024-01041");

  sectionTitle(doc, "Policyholder Information");
  row(doc, [["Full Name", "Kevin R. Slate"], ["Policy Number", "APX-AUTO-334456"], ["Date of Birth", "5 August 1979"]]);
  row(doc, [["Email", "k.slate99@fastmail.example"], ["Phone", "(702) 555-0817"], ["Member Since", "October 2024"]]);

  divider(doc);
  sectionTitle(doc, "Vehicle Details");
  row(doc, [["Year / Make / Model", "2019 Ford F-150 XLT"], ["VIN", "1FTEW1EP9KFA77712"], ["License Plate", "NV-8821X"]]);

  divider(doc);
  sectionTitle(doc, "Incident Details");
  row(doc, [["Date of Incident", "November 5, 2024"], ["Time", "Late evening"], ["Location", "Las Vegas, NV (exact address unknown)"]]);
  row(doc, [["Type of Loss", "Collision"], ["Police Report #", "N/A — not reported to police"], ["Other Party", "Unknown / hit and run"]]);

  doc.fontSize(8).font("Helvetica-Bold").fillColor("#6b7280")
    .text("INCIDENT DESCRIPTION", 50, doc.y).moveDown(0.3)
    .font("Helvetica").fillColor("#111827").fontSize(10)
    .text(
      "My truck was parked and I came back to find the front end damaged. It was a hit and run. No witnesses. I'm not sure exactly where it happened.",
      50, doc.y, { width: doc.page.width - 100 }
    ).moveDown(1.2);

  divider(doc);
  sectionTitle(doc, "Damage & Costs");
  row(doc, [["Repair Shop", "Quick Fix Auto (cash estimate only)"], ["Estimate Date", "November 6, 2024"], ["Estimate #", "N/A"]]);
  row(doc, [["Repair Estimate", "$11,400.00"], ["Rental Car", "$1,200.00"], ["Total Claimed Amount", "$12,600.00"]]);

  doc.fontSize(9).font("Helvetica").fillColor("#6b7280")
    .text("Note: written estimate not yet available, verbal quote from mechanic.", 50, doc.y, { width: doc.page.width - 100 });

  signatureBlock(doc, "Kevin R. Slate", "November 7, 2024");
  save(doc, "05_fraud_auto_slate_claim1.pdf");
}

function makeFraudulentClaim2() {
  // Same claimant, second claim 12 days later
  const doc = newDoc();
  header(doc, "PROPERTY DAMAGE CLAIM", "PROP-2024-01509");

  sectionTitle(doc, "Policyholder Information");
  row(doc, [["Full Name", "Kevin R. Slate"], ["Policy Number", "APX-HOM-334457"], ["Email", "k.slate99@fastmail.example"]]);
  row(doc, [["Property Address", "88 Desert Rose Blvd, Las Vegas, NV 89101"], ["Phone", "(702) 555-0817"], ["Member Since", "October 2024"]]);

  divider(doc);
  sectionTitle(doc, "Incident Information");
  row(doc, [["Date of Loss", "November 17, 2024"], ["Cause of Loss", "Theft / Burglary"], ["Police Report?", "In progress"]]);
  row(doc, [["Items Stolen", "Electronics, jewellery, tools"], ["Was property occupied?", "No — was travelling"], ["Alarm System?", "No"]]);

  doc.fontSize(8).font("Helvetica-Bold").fillColor("#6b7280")
    .text("DESCRIPTION OF LOSS", 50, doc.y).moveDown(0.3)
    .font("Helvetica").fillColor("#111827").fontSize(10)
    .text(
      "Came home and found the back door forced open. Multiple items were stolen from the property. I was out of town at the time.",
      50, doc.y, { width: doc.page.width - 100 }
    ).moveDown(1.2);

  divider(doc);
  sectionTitle(doc, "Estimate of Loss");
  const items = [
    ["MacBook Pro (2023)", "$3,800.00"],
    ["55\" OLED TV (LG)", "$1,600.00"],
    ["PlayStation 5 + accessories", "$850.00"],
    ["Diamond engagement ring", "$9,500.00"],
    ["Gold chain jewellery (2 pieces)", "$3,200.00"],
    ["Dewalt power tool set", "$1,400.00"],
    ["Cash kept at home", "$2,500.00"],
    ["Miscellaneous electronics", "$1,800.00"],
  ];
  let rowY = doc.y;
  doc.rect(50, rowY, doc.page.width - 100, 18).fill("#f8fafc");
  doc.fontSize(8).font("Helvetica-Bold").fillColor("#374151")
    .text("Item", 58, rowY + 5).text("Claimed Value", doc.page.width - 130, rowY + 5);
  rowY += 22;
  let total = 0;
  items.forEach(([item, amt], i) => {
    if (i % 2 === 0) doc.rect(50, rowY, doc.page.width - 100, 16).fill("#f9fafb");
    doc.fontSize(8.5).font("Helvetica").fillColor("#111827")
      .text(item, 58, rowY + 3, { width: 340 }).text(amt, doc.page.width - 130, rowY + 3);
    total += parseFloat(amt.replace(/[$,]/g, ""));
    rowY += 17;
  });
  doc.rect(50, rowY, doc.page.width - 100, 20).fill("#991b1b");
  doc.fontSize(9).font("Helvetica-Bold").fillColor("#ffffff")
    .text("TOTAL CLAIMED", 58, rowY + 5)
    .text(`$${total.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, doc.page.width - 130, rowY + 5);
  doc.fillColor("#000000");
  doc.y = rowY + 30;
  doc.fontSize(9).font("Helvetica").fillColor("#6b7280")
    .text("Note: Purchase receipts not available — items were gifts or bought with cash.", 50, doc.y, { width: doc.page.width - 100 });

  signatureBlock(doc, "Kevin R. Slate", "November 18, 2024");
  save(doc, "06_fraud_property_slate_claim2.pdf");
}

function makeLifeClaim() {
  const doc = newDoc();
  header(doc, "LIFE INSURANCE — DEATH BENEFIT CLAIM", "LIFE-2024-00091");

  doc.rect(50, doc.y, doc.page.width - 100, 32).fill("#fef2f2").strokeColor("#fca5a5").lineWidth(0.5).stroke();
  doc.fontSize(9).font("Helvetica-Bold").fillColor("#991b1b")
    .text("SENSITIVE DOCUMENT — Handle with care. Beneficiary confidentiality applies.", 60, doc.y - 22);
  doc.fillColor("#000000").moveDown(2);

  sectionTitle(doc, "Deceased Policyholder");
  row(doc, [["Full Name", "Robert A. Kimura"], ["Policy Number", "APX-LIFE-119834"], ["Date of Birth", "March 3, 1950"]]);
  row(doc, [["Date of Death", "October 8, 2024"], ["Place of Death", "St. Mary's Medical Center, San Diego, CA"], ["Cause of Death", "Natural causes — cardiac arrest"]]);
  row(doc, [["Policy Face Value", "$500,000.00"], ["Policy Type", "Whole Life"], ["In Force Since", "June 1, 1998"]]);

  divider(doc);
  sectionTitle(doc, "Primary Beneficiary (Claimant)");
  row(doc, [["Name", "Linda M. Kimura (spouse)"], ["Relationship", "Spouse"], ["DOB", "July 14, 1952"]]);
  row(doc, [["Address", "4421 Coastal View Lane, San Diego, CA 92130"], ["Phone", "(858) 555-0301"], ["Email", "l.kimura@email.example"]]);
  row(doc, [["SSN (last 4)", "••••  7841"], ["Bank (for EFT)", "Pacific Premier Bank — Acct ••••2209"], ["ID Provided", "CA Driver License #K7241038"]]);

  divider(doc);
  sectionTitle(doc, "Documents Submitted");
  const docs = [
    "Certified Death Certificate (San Diego County Recorder, Cert #2024-SD-081144)",
    "Original Policy Document",
    "Beneficiary ID — California Driver License",
    "Completed Claimant Statement (APX Form L-4)",
    "Physician Statement of Cause of Death (Dr. Anita Sharma, MD — Attending Cardiologist)",
    "Letters Testamentary (if applicable — probate court order)",
  ];
  docs.forEach((d) => {
    doc.fontSize(9).font("Helvetica").fillColor("#374151").text(`• ${d}`, 58, doc.y, { width: doc.page.width - 120 }).moveDown(0.3);
  });

  divider(doc);
  sectionTitle(doc, "Benefit Calculation");
  row(doc, [["Base Death Benefit", "$500,000.00"], ["Accidental Death Rider", "N/A"], ["Outstanding Loans Against Policy", "$0.00"]]);
  row(doc, [["Gross Benefit Payable", "$500,000.00"], ["Federal Withholding (elected)", "None"], ["Net Benefit Payable", "$500,000.00"]]);

  signatureBlock(doc, "Linda M. Kimura", "October 22, 2024");
  save(doc, "07_life_claim_kimura.pdf");
}

// ─── Run ─────────────────────────────────────────────────────────────────────

console.log("\nGenerating test documents...\n");
makeAutoClaim();
makeHealthClaim();
makePropertyClaim();
makeTravelClaim();
makeFraudulentClaim1();
makeFraudulentClaim2();
makeLifeClaim();
console.log("\nDone. Files saved to test-documents/\n");
