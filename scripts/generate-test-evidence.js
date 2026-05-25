#!/usr/bin/env node
/**
 * Generate test evidence PDFs for policy claim testing.
 * Each document matches what the corresponding policy requires.
 * Run with: node scripts/generate-test-evidence.js
 */

const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "../test-documents");

function newDoc() {
  return new PDFDocument({ margin: 60, size: "LETTER" });
}

function save(doc, filename) {
  return new Promise((resolve) => {
    const out = fs.createWriteStream(path.join(OUT, filename));
    doc.pipe(out);
    doc.end();
    out.on("finish", () => {
      console.log(`  ✓  ${filename}`);
      resolve();
    });
  });
}

function hr(doc) {
  doc.moveTo(60, doc.y).lineTo(550, doc.y).strokeColor("#cccccc").lineWidth(0.5).stroke().moveDown(0.5);
}

function field(doc, label, value) {
  doc.font("Helvetica-Bold").fontSize(9).text(label.toUpperCase(), { continued: false });
  doc.font("Helvetica").fontSize(10).text(value).moveDown(0.4);
}

// ─────────────────────────────────────────────────────────────────────────────
// POLICY 01 — AUTO (Hartwell)
// Required: police report within 24h + repair estimates
// ─────────────────────────────────────────────────────────────────────────────

async function evidence_01a_police_report() {
  const doc = newDoc();

  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("RIVERSIDE COUNTY SHERIFF'S DEPARTMENT", { align: "center" });
  doc.fontSize(18).font("Helvetica-Bold").fillColor("#000000").text("TRAFFIC INCIDENT REPORT", { align: "center" }).moveDown(0.3);
  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("Official Copy — For Insurance Purposes", { align: "center" }).moveDown(1);
  hr(doc);

  doc.fillColor("#000000");
  field(doc, "Report Number", "RSO-2025-044871");
  field(doc, "Report Date & Time", "March 14, 2025 — 07:42 AM");
  field(doc, "Responding Officer", "Deputy T. Morales  |  Badge #4412");
  field(doc, "Incident Classification", "Hit-and-Run — Unattended Vehicle (CVC 20002)");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Incident Details").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Location", "2840 Maple Grove Drive, Murrieta, CA 92562 (private parking lot)");
  field(doc, "Date of Incident", "March 13, 2025 (discovered March 14, 2025 at approx. 07:30 AM)");
  field(doc, "Vehicle", "2021 Honda Civic  |  Silver  |  CA Plate: 8TXK492");
  field(doc, "Owner", "James R. Hartwell  |  DOB: 1988-06-17");
  field(doc, "Owner Address", "2840 Maple Grove Drive, Apt 14B, Murrieta, CA 92562");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Narrative").moveDown(0.4);
  doc.font("Helvetica").fontSize(10).text(
    "On March 14, 2025, at approximately 07:42 AM, this deputy responded to a reported hit-and-run involving " +
    "an unattended vehicle in the parking lot of 2840 Maple Grove Drive. The reporting party, James R. Hartwell, " +
    "stated he parked his 2021 Honda Civic the previous evening at approximately 10:15 PM. Upon returning to the " +
    "vehicle on the morning of March 14, he discovered significant damage to the rear bumper and trunk lid. " +
    "No witnesses were identified. The suspect vehicle and driver were not located. Photographs of the damage " +
    "were taken and are attached to this report. CCTV footage from the lot was requested from property management."
  ).moveDown(0.8);
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Damage Assessment (Field Observation)").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Rear Bumper", "Significant impact damage — cracked and partially detached");
  field(doc, "Trunk Lid", "Dented, paint scraped across full width");
  field(doc, "Estimated Damage Category", "Moderate — repair recommended");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Actions Taken").moveDown(0.4);
  doc.font("Helvetica").fontSize(10).text(
    "Report filed per CVC 20002. Case assigned to traffic division for follow-up. Vehicle owner advised to " +
    "contact their insurance carrier and obtain repair estimates."
  ).moveDown(0.8);
  hr(doc);

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("This report was filed within 24 hours of discovery of the incident, in compliance with policy reporting requirements.", { align: "center" })
    .moveDown(0.3)
    .text("Certified true copy — Riverside County Sheriff's Department Records Division", { align: "center" });

  return save(doc, "evidence_01a_police_report.pdf");
}

async function evidence_01b_repair_estimate() {
  const doc = newDoc();

  doc.fontSize(18).font("Helvetica-Bold").text("VALLEY AUTO BODY & COLLISION", { align: "center" }).moveDown(0.2);
  doc.fontSize(10).font("Helvetica").fillColor("#555555")
    .text("1190 Commerce Center Dr, Murrieta, CA 92562  |  (951) 555-0184  |  CA BAR License #AB-78834", { align: "center" })
    .moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  doc.fontSize(14).font("Helvetica-Bold").text("REPAIR ESTIMATE", { align: "center" }).moveDown(0.5);

  field(doc, "Estimate Number", "VAB-2025-0314-01");
  field(doc, "Date", "March 14, 2025");
  field(doc, "Estimator", "Carlos Vega — Certified Collision Estimator");
  field(doc, "Customer", "James R. Hartwell");
  field(doc, "Vehicle", "2021 Honda Civic LX  |  Silver  |  CA 8TXK492  |  VIN: 2HGFC2F69MH503847");
  hr(doc);

  // Line items table
  doc.font("Helvetica-Bold").fontSize(10);
  doc.text("Description", 60, doc.y, { width: 280 });
  doc.text("Labor (hrs)", 350, doc.y - doc.currentLineHeight(), { width: 80, align: "right" });
  doc.text("Parts", 430, doc.y - doc.currentLineHeight(), { width: 60, align: "right" });
  doc.text("Total", 490, doc.y - doc.currentLineHeight(), { width: 60, align: "right" });
  doc.moveDown(0.3);
  hr(doc);

  const items = [
    ["Rear bumper cover — remove & replace (OEM)",     "2.5",  "$618.00",  "$803.50"],
    ["Rear bumper reinforcement bar — R&R",            "1.0",  "$247.00",  "$307.00"],
    ["Trunk lid — straighten & refinish",              "3.5",  "$0.00",    "$490.00"],
    ["Paint blending — adjacent panels",               "2.0",  "$0.00",    "$280.00"],
    ["Body filler & prep work",                        "1.0",  "$45.00",   "$185.00"],
    ["Alignment check post-repair",                    "0.5",  "$0.00",    "$70.00"],
  ];

  doc.font("Helvetica").fontSize(10);
  let subtotal = 0;
  for (const [desc, labor, parts, total] of items) {
    const y = doc.y;
    doc.text(desc, 60, y, { width: 280 });
    doc.text(labor, 350, y, { width: 80, align: "right" });
    doc.text(parts, 430, y, { width: 60, align: "right" });
    doc.text(total, 490, y, { width: 60, align: "right" });
    doc.moveDown(0.5);
    subtotal += parseFloat(total.replace(/[$,]/g, ""));
  }
  hr(doc);

  const tax = subtotal * 0.0875;
  const grandTotal = subtotal + tax;

  doc.font("Helvetica").fontSize(10);
  doc.text("Subtotal", 390, doc.y, { width: 100, align: "right" }).text(`$${subtotal.toFixed(2)}`, 490, doc.y - doc.currentLineHeight(), { width: 60, align: "right" }).moveDown(0.4);
  doc.text("Sales Tax (8.75%)", 390, doc.y, { width: 100, align: "right" }).text(`$${tax.toFixed(2)}`, 490, doc.y - doc.currentLineHeight(), { width: 60, align: "right" }).moveDown(0.4);
  doc.font("Helvetica-Bold").fontSize(11);
  doc.text("TOTAL ESTIMATE", 350, doc.y, { width: 140, align: "right" }).text(`$${grandTotal.toFixed(2)}`, 490, doc.y - doc.currentLineHeight(), { width: 60, align: "right" }).moveDown(1);
  hr(doc);

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("Estimate valid for 30 days. Final cost subject to change upon teardown inspection. Parts availability may affect timeline.", { align: "center" })
    .moveDown(0.3)
    .text("Signature: ___________________________  Date: March 14, 2025", { align: "center" });

  return save(doc, "evidence_01b_repair_estimate.pdf");
}

// ─────────────────────────────────────────────────────────────────────────────
// POLICY 02 — HEALTH (Reyes)
// Required: itemized hospital bill + physician discharge summary
// ─────────────────────────────────────────────────────────────────────────────

async function evidence_02a_hospital_bill() {
  const doc = newDoc();

  doc.fontSize(18).font("Helvetica-Bold").text("ST. AUGUSTINE MEDICAL CENTER", { align: "center" }).moveDown(0.2);
  doc.fontSize(10).font("Helvetica").fillColor("#555555")
    .text("4500 Medical Plaza Blvd, San Antonio, TX 78229  |  (210) 555-0200  |  NPI: 1234567890", { align: "center" })
    .moveDown(0.3).text("Tax ID: 74-1234567  |  CLIA: 45D1234567", { align: "center" }).moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  doc.fontSize(14).font("Helvetica-Bold").text("ITEMIZED STATEMENT OF CHARGES", { align: "center" }).moveDown(0.5);

  field(doc, "Account Number", "SAMC-2025-0389142");
  field(doc, "Patient Name", "Sofia M. Reyes");
  field(doc, "Date of Birth", "July 22, 1990");
  field(doc, "Admission Date", "February 18, 2025");
  field(doc, "Discharge Date", "February 20, 2025");
  field(doc, "Diagnosis", "Acute Appendicitis (ICD-10: K37)");
  field(doc, "Procedure", "Laparoscopic Appendectomy (CPT: 44950)");
  field(doc, "Attending Physician", "Dr. Marcus Webb, MD — General Surgery  |  NPI: 9876543210");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Itemized Charges").moveDown(0.4);

  const charges = [
    ["Room & Board — Semi-Private (2 nights)", "2",  "$3,200.00", "$6,400.00"],
    ["Operating Room — 2.5 hrs",               "1",  "$4,100.00", "$4,100.00"],
    ["Anesthesia — General",                   "1",  "$1,800.00", "$1,800.00"],
    ["Recovery Room",                           "1",  "$620.00",   "$620.00"],
    ["Laboratory — CBC, CMP, Coagulation",      "1",  "$485.00",   "$485.00"],
    ["CT Abdomen/Pelvis w/ contrast",           "1",  "$2,100.00", "$2,100.00"],
    ["Surgical supplies & instruments",         "1",  "$940.00",   "$940.00"],
    ["IV fluids & medications",                 "1",  "$380.00",   "$380.00"],
    ["Pathology — appendix specimen",           "1",  "$310.00",   "$310.00"],
    ["Nursing care & monitoring",               "2",  "$215.00",   "$430.00"],
  ];

  doc.font("Helvetica-Bold").fontSize(9);
  doc.text("Service", 60, doc.y, { width: 270 });
  doc.text("Units", 335, doc.y - doc.currentLineHeight(), { width: 50, align: "right" });
  doc.text("Unit Cost", 385, doc.y - doc.currentLineHeight(), { width: 80, align: "right" });
  doc.text("Amount", 465, doc.y - doc.currentLineHeight(), { width: 80, align: "right" });
  doc.moveDown(0.3);
  hr(doc);

  doc.font("Helvetica").fontSize(9);
  let total = 0;
  for (const [svc, units, unit, amt] of charges) {
    const y = doc.y;
    doc.text(svc, 60, y, { width: 270 });
    doc.text(units, 335, y, { width: 50, align: "right" });
    doc.text(unit, 385, y, { width: 80, align: "right" });
    doc.text(amt, 465, y, { width: 80, align: "right" });
    doc.moveDown(0.4);
    total += parseFloat(amt.replace(/[$,]/g, ""));
  }
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11);
  doc.text("TOTAL CHARGES", 365, doc.y, { width: 100, align: "right" });
  doc.text(`$${total.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, 465, doc.y - doc.currentLineHeight(), { width: 80, align: "right" }).moveDown(1);
  hr(doc);

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("This is an itemized statement of all charges incurred during the above stay. For billing inquiries call (210) 555-0201.", { align: "center" })
    .moveDown(0.3).text("This document is provided for insurance claim purposes upon patient request.", { align: "center" });

  return save(doc, "evidence_02a_hospital_bill.pdf");
}

async function evidence_02b_discharge_summary() {
  const doc = newDoc();

  doc.fontSize(16).font("Helvetica-Bold").text("ST. AUGUSTINE MEDICAL CENTER", { align: "center" }).moveDown(0.2);
  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("Department of General Surgery", { align: "center" }).moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  doc.fontSize(13).font("Helvetica-Bold").text("PHYSICIAN DISCHARGE SUMMARY", { align: "center" }).moveDown(0.5);

  field(doc, "Patient", "Sofia M. Reyes  |  DOB: July 22, 1990  |  MRN: 7823041");
  field(doc, "Admission", "February 18, 2025");
  field(doc, "Discharge", "February 20, 2025");
  field(doc, "Attending", "Dr. Marcus Webb, MD — Board Certified General Surgery");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Admitting Diagnosis").moveDown(0.3);
  doc.font("Helvetica").fontSize(10).text("Acute appendicitis with right lower quadrant pain, fever (38.9°C), and elevated WBC 14,200/μL.").moveDown(0.6);

  doc.font("Helvetica-Bold").fontSize(11).text("Hospital Course").moveDown(0.3);
  doc.font("Helvetica").fontSize(10).text(
    "Patient presented to the ED on February 18, 2025 at 14:30 with a 12-hour history of periumbilical pain " +
    "migrating to the right lower quadrant, nausea, and low-grade fever. CT abdomen/pelvis confirmed acute " +
    "non-perforated appendicitis. Patient was taken to the OR the same evening. Laparoscopic appendectomy " +
    "was performed without complications under general anesthesia. Operative time: 47 minutes. Patient " +
    "tolerated the procedure well, was extubated in the OR, and transferred to the surgical floor. Post-op " +
    "course was unremarkable. Diet advanced on POD 1. Ambulating independently on POD 2. Discharged home " +
    "on February 20, 2025 in stable condition."
  ).moveDown(0.6);

  doc.font("Helvetica-Bold").fontSize(11).text("Discharge Diagnosis").moveDown(0.3);
  doc.font("Helvetica").fontSize(10).text("Acute appendicitis — treated surgically. Full recovery expected.").moveDown(0.6);

  doc.font("Helvetica-Bold").fontSize(11).text("Discharge Instructions").moveDown(0.3);
  doc.font("Helvetica").fontSize(10)
    .text("• No strenuous activity for 2 weeks. Light walking encouraged.")
    .text("• Wound care: keep incision sites clean and dry. Remove steri-strips at 1 week.")
    .text("• Diet: regular as tolerated.")
    .text("• Medications: Ibuprofen 400mg as needed for pain; Cephalexin 500mg TID × 5 days.")
    .text("• Return to ED for fever >38.5°C, increasing pain, or signs of wound infection.")
    .text("• Follow-up with Dr. Webb in 2 weeks.").moveDown(0.8);
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(10).text("Electronically signed by:");
  doc.font("Helvetica").fontSize(10).text("Dr. Marcus Webb, MD — General Surgery").text("February 20, 2025  |  16:45");

  return save(doc, "evidence_02b_discharge_summary.pdf");
}

// ─────────────────────────────────────────────────────────────────────────────
// POLICY 03 — PROPERTY (Chan)
// Required: police report within 48h + proof of purchase for items >$500
// ─────────────────────────────────────────────────────────────────────────────

async function evidence_03a_police_report() {
  const doc = newDoc();

  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("SAN FRANCISCO POLICE DEPARTMENT", { align: "center" });
  doc.fontSize(18).font("Helvetica-Bold").fillColor("#000000").text("BURGLARY REPORT", { align: "center" }).moveDown(0.3);
  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("Official Copy — Incident Report", { align: "center" }).moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  field(doc, "Report Number", "SFPD-2025-BR-19482");
  field(doc, "Date Filed", "March 15, 2025 — 09:14 AM");
  field(doc, "Responding Officer", "Officer D. Nakamura  |  Badge #7731  |  Richmond District Station");
  field(doc, "Incident Type", "Residential Burglary — Second Degree (PC 459)");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Incident Details").moveDown(0.4);
  field(doc, "Location", "482 Clement Street, Apt 3F, San Francisco, CA 94118");
  field(doc, "Date/Time of Incident", "March 14, 2025, approx. 09:00 AM – 05:30 PM (during victim's working hours)");
  field(doc, "Date/Time Discovered", "March 14, 2025, approx. 05:45 PM");
  field(doc, "Point of Entry", "Rear sliding window — latch forced, no glass broken");
  field(doc, "Reporting Party", "James K. Chan  |  DOB: 1991-03-22  |  Tenant at above address");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Property Reported Stolen").moveDown(0.4);
  const items = [
    ["Apple MacBook Pro 14\" (2023), Space Gray",  "SN: C02XR1XQJGH4",  "$2,199.00"],
    ["Sony Alpha A7 III Mirrorless Camera",         "SN: 3094827",        "$2,498.00"],
    ["Sony FE 50mm f/1.8 Lens",                    "SN: 1829304",        "$249.00"],
  ];
  doc.font("Helvetica-Bold").fontSize(9);
  doc.text("Item", 60, doc.y, { width: 250 });
  doc.text("Serial Number", 315, doc.y - doc.currentLineHeight(), { width: 140 });
  doc.text("Est. Value", 455, doc.y - doc.currentLineHeight(), { width: 90, align: "right" });
  doc.moveDown(0.3);
  hr(doc);
  doc.font("Helvetica").fontSize(9);
  for (const [item, sn, val] of items) {
    const y = doc.y;
    doc.text(item, 60, y, { width: 250 });
    doc.text(sn, 315, y, { width: 140 });
    doc.text(val, 455, y, { width: 90, align: "right" });
    doc.moveDown(0.5);
  }
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Narrative").moveDown(0.3);
  doc.font("Helvetica").fontSize(10).text(
    "On March 14, 2025 at approximately 05:55 PM, this officer responded to a report of a residential " +
    "burglary at 482 Clement Street, Apt 3F. The victim, James K. Chan, stated he left for work at " +
    "approximately 09:00 AM and returned home at approximately 05:45 PM to discover his apartment had " +
    "been entered through the rear sliding window. The apartment was in disarray. The victim identified " +
    "the above items as stolen. Crime scene technicians processed the scene. No suspects identified at " +
    "this time. Investigation ongoing."
  ).moveDown(0.6);
  hr(doc);

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("Report filed within 48 hours of incident discovery as required. Case Number: SFPD-2025-BR-19482", { align: "center" });

  return save(doc, "evidence_03a_police_report.pdf");
}

async function evidence_03b_purchase_receipts() {
  const doc = newDoc();

  doc.fontSize(16).font("Helvetica-Bold").text("PROOF OF PURCHASE", { align: "center" }).moveDown(0.2);
  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("Compiled for Insurance Claim — Policy Holder: James K. Chan", { align: "center" }).moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  // Item 1 — MacBook Pro
  doc.fontSize(12).font("Helvetica-Bold").text("1.  Apple MacBook Pro 14\" (2023)").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Retailer", "Apple Store — Union Square, San Francisco, CA");
  field(doc, "Purchase Date", "October 3, 2023");
  field(doc, "Order Number", "W925346781");
  field(doc, "Serial Number", "C02XR1XQJGH4");
  field(doc, "Model", "MacBook Pro 14\" — M2 Pro, 16GB RAM, 512GB SSD, Space Gray");
  field(doc, "Purchase Price", "$2,199.00 (incl. tax: $2,390.41)");
  field(doc, "Payment Method", "Visa ending 4821");
  hr(doc);

  // Item 2 — Sony Camera
  doc.fontSize(12).font("Helvetica-Bold").text("2.  Sony Alpha A7 III Mirrorless Camera").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Retailer", "Adorama Camera — Online (adorama.com)");
  field(doc, "Purchase Date", "January 18, 2024");
  field(doc, "Order Number", "ADO-2024-0118-88421");
  field(doc, "Serial Number", "3094827");
  field(doc, "Model", "Sony ILCE-7M3 Alpha A7 III Body Only");
  field(doc, "Purchase Price", "$2,198.00 + $49.00 shipping = $2,247.00");
  field(doc, "Payment Method", "PayPal — confirmed delivery January 23, 2024");
  hr(doc);

  // Item 3 — Lens
  doc.fontSize(12).font("Helvetica-Bold").text("3.  Sony FE 50mm f/1.8 Lens").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Retailer", "B&H Photo Video — Online (bhphotovideo.com)");
  field(doc, "Purchase Date", "February 2, 2024");
  field(doc, "Order Number", "BH-ORD-20240202-44910");
  field(doc, "Serial Number", "1829304");
  field(doc, "Model", "Sony SEL50F18F FE 50mm f/1.8 Lens");
  field(doc, "Purchase Price", "$249.00 (free shipping)");
  field(doc, "Payment Method", "Visa ending 4821");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11);
  const totalVal = 2199 + 2498 + 249;
  doc.text(`Total Value of Stolen Items: $${totalVal.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, { align: "right" }).moveDown(1);

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("All purchase records are available upon request. Serial numbers match those reported to SFPD (Report #SFPD-2025-BR-19482).", { align: "center" });

  return save(doc, "evidence_03b_purchase_receipts.pdf");
}

// ─────────────────────────────────────────────────────────────────────────────
// POLICY 04 — TRAVEL (Okonkwo)
// Required: airline written confirmation of cancellation + expense receipts
// ─────────────────────────────────────────────────────────────────────────────

async function evidence_04a_airline_confirmation() {
  const doc = newDoc();

  doc.fontSize(18).font("Helvetica-Bold").text("TRANSATLANTIC AIRWAYS", { align: "center" }).moveDown(0.2);
  doc.fontSize(10).font("Helvetica").fillColor("#555555")
    .text("Customer Relations Department  |  customerrelations@transatlanticair.example", { align: "center" })
    .moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  doc.fontSize(13).font("Helvetica-Bold").text("OFFICIAL FLIGHT CANCELLATION CONFIRMATION", { align: "center" }).moveDown(0.5);

  field(doc, "Reference Number", "TAW-CXL-2025-0421-88734");
  field(doc, "Date of Correspondence", "April 22, 2025");
  field(doc, "Passenger Name", "Amara N. Okonkwo");
  field(doc, "Booking Reference", "OKONWO-TAW-8821K");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Cancelled Flight Details").moveDown(0.4);
  field(doc, "Flight Number", "TAW 0482");
  field(doc, "Route", "Lagos (LOS) → London Heathrow (LHR) → Chicago O'Hare (ORD)");
  field(doc, "Originally Scheduled Departure", "April 21, 2025 — 22:15 WAT (LOS)");
  field(doc, "Originally Scheduled Arrival", "April 22, 2025 — 16:40 CDT (ORD)");
  field(doc, "Cancellation Reason", "Severe weather — tropical storm advisory (NOTAM: LOS/2025-04-21/WX-STMS)");
  field(doc, "Cancellation Notice Issued", "April 21, 2025 — 17:30 WAT (approx. 4.75 hours before departure)");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Official Statement").moveDown(0.4);
  doc.font("Helvetica").fontSize(10).text(
    "This letter confirms that Transatlantic Airways flight TAW 0482 scheduled for departure on April 21, 2025 " +
    "from Murtala Muhammed International Airport (LOS) was cancelled due to a tropical weather advisory issued " +
    "by the Nigerian Meteorological Agency. The cancellation was operational in nature and was not within the " +
    "passenger's control. The next available rebooking on the same route was April 23, 2025 at 22:15 WAT, " +
    "resulting in a delay of approximately 48 hours."
  ).moveDown(0.6);
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Compensation Offered by Airline").moveDown(0.3);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Meal Vouchers", "$45 USD equivalent (redeemed at LOS airport)");
  field(doc, "Hotel Accommodation", "Not provided — passenger chose own accommodation");
  field(doc, "Ticket Reissuance", "Free rebooking on TAW 0484, April 23, 2025");
  hr(doc);

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("This document constitutes official written confirmation of cancellation as required by travel insurance policies.", { align: "center" })
    .moveDown(0.3)
    .text("Issued by: Customer Relations — Transatlantic Airways  |  Ref: TAW-CXL-2025-0421-88734", { align: "center" });

  return save(doc, "evidence_04a_airline_confirmation.pdf");
}

async function evidence_04b_expense_receipts() {
  const doc = newDoc();

  doc.fontSize(16).font("Helvetica-Bold").text("ADDITIONAL EXPENSE RECEIPTS", { align: "center" }).moveDown(0.2);
  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("Travel Insurance Claim — Amara N. Okonkwo  |  Flight TAW 0482 Cancellation", { align: "center" }).moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  // Hotel
  doc.fontSize(12).font("Helvetica-Bold").text("1.  Emergency Hotel — Lagos Airport Suites").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Hotel", "Lagos Airport Suites & Hotel, Ikeja, Lagos");
  field(doc, "Check-in", "April 21, 2025 — 21:00 WAT");
  field(doc, "Check-out", "April 23, 2025 — 18:00 WAT");
  field(doc, "Room Type", "Standard Double — 2 nights");
  field(doc, "Booking Method", "Walk-in (no advance reservation available)");
  field(doc, "Receipt Number", "LAS-HTL-2025-04-21-3847");
  field(doc, "Amount Paid", "₦135,000 NGN (approx. $88.00 USD at April 2025 rate)");
  hr(doc);

  // Meals
  doc.fontSize(12).font("Helvetica-Bold").text("2.  Meals During Delay (April 21–23, 2025)").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  const meals = [
    ["Dinner — April 21", "Airport restaurant, LOS", "$18.40"],
    ["Breakfast — April 22", "Hotel restaurant",     "$12.50"],
    ["Lunch — April 22",    "Shoprite food court",   "$14.20"],
    ["Dinner — April 22",   "Hotel restaurant",      "$22.80"],
    ["Breakfast — April 23","Hotel restaurant",      "$12.50"],
  ];
  for (const [meal, loc, amt] of meals) {
    const y = doc.y;
    doc.text(meal, 60, y, { width: 180 });
    doc.text(loc, 245, y, { width: 200 });
    doc.text(amt, 445, y, { width: 90, align: "right" });
    doc.moveDown(0.4);
  }
  doc.font("Helvetica-Bold").fontSize(9).text("Meal subtotal", 445 - 150, doc.y, { width: 150, align: "right" }).text("$80.40", 445, doc.y - doc.currentLineHeight(), { width: 90, align: "right" }).moveDown(0.5);
  hr(doc);

  // Transport
  doc.fontSize(12).font("Helvetica-Bold").text("3.  Ground Transportation").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "April 21 — Airport to hotel", "Uber — Receipt #UB-20250421-LOS-8821  →  ₦7,800 (~$5.10)");
  field(doc, "April 23 — Hotel to airport", "Uber — Receipt #UB-20250423-LOS-9031  →  ₦8,200 (~$5.35)");
  hr(doc);

  const total = 88.00 + 80.40 + 5.10 + 5.35;
  doc.font("Helvetica-Bold").fontSize(12).text(`TOTAL ADDITIONAL EXPENSES: $${total.toFixed(2)} USD`, { align: "right" }).moveDown(1);

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("All amounts in USD at April 2025 exchange rates. Original receipts available upon request.", { align: "center" });

  return save(doc, "evidence_04b_expense_receipts.pdf");
}

async function evidence_04c_booking_confirmations() {
  const doc = newDoc();

  doc.fontSize(16).font("Helvetica-Bold").text("ORIGINAL BOOKING CONFIRMATIONS", { align: "center" }).moveDown(0.2);
  doc.fontSize(10).font("Helvetica").fillColor("#555555")
    .text("Travel Insurance Claim — Amara N. Okonkwo  |  Non-Refundable Payment Proof", { align: "center" })
    .moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  // ── Section 1: Flight Booking ──────────────────────────────────────────────
  doc.fontSize(13).font("Helvetica-Bold").text("1.  Original Flight Booking — Transatlantic Airways").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);

  field(doc, "Booking Reference", "OKONWO-TAW-8821K");
  field(doc, "Booking Date", "March 4, 2025");
  field(doc, "Passenger", "Amara N. Okonkwo");
  field(doc, "Flight", "TAW 0482  —  LOS (Lagos) → LHR (London) → ORD (Chicago)");
  field(doc, "Scheduled Departure", "April 21, 2025 — 22:15 WAT");
  field(doc, "Fare Class", "Economy Saver (non-refundable, non-changeable)");
  field(doc, "Base Fare", "$612.00 USD");
  field(doc, "Taxes & Fees", "$189.50 USD");
  field(doc, "Total Charged", "$801.50 USD");
  field(doc, "Payment Method", "Visa ending 4821 — charged March 4, 2025");
  field(doc, "Fare Rules", "NON-REFUNDABLE. Changes not permitted after ticketing. No residual value on cancellation.");

  doc.moveDown(0.4);
  doc.font("Helvetica-Bold").fontSize(9).fillColor("#cc3300")
    .text("⚠  Economy Saver fares are non-refundable. Ticket value forfeited upon cancellation regardless of cause.", { indent: 10 })
    .moveDown(0.3);
  doc.fillColor("#000000");

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("Issued by: Transatlantic Airways Reservations  |  Booking Confirmation #TAW-BKG-2025-03-04-8821K", { indent: 10 })
    .moveDown(0.3);
  doc.fillColor("#000000");
  hr(doc);

  // ── Section 2: Destination Hotel Booking ──────────────────────────────────
  doc.fontSize(13).font("Helvetica-Bold").text("2.  Forfeited Hotel Reservation — Chicago").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);

  field(doc, "Hotel", "The Riverview Suites Chicago, 330 N. Wabash Ave, Chicago, IL 60611");
  field(doc, "Confirmation Number", "RVS-CHI-20250312-49072");
  field(doc, "Booking Date", "March 12, 2025");
  field(doc, "Guest Name", "Amara N. Okonkwo");
  field(doc, "Check-in", "April 22, 2025");
  field(doc, "Check-out", "April 26, 2025  (4 nights)");
  field(doc, "Room Type", "Deluxe River View King");
  field(doc, "Rate Type", "Advance Purchase — Non-Refundable");
  field(doc, "Nightly Rate", "$189.00 USD × 4 nights");
  field(doc, "Total Charged", "$756.00 USD (includes taxes & resort fee)");
  field(doc, "Payment Method", "Visa ending 4821 — charged at time of booking, March 12, 2025");
  field(doc, "Cancellation Policy", "NON-REFUNDABLE. Full amount forfeited if cancelled or guest does not arrive.");

  doc.moveDown(0.4);
  doc.font("Helvetica-Bold").fontSize(9).fillColor("#cc3300")
    .text("⚠  Advance Purchase rate is fully non-refundable. $756.00 charged and forfeited due to flight cancellation.", { indent: 10 })
    .moveDown(0.3);
  doc.fillColor("#000000");

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("Issued by: The Riverview Suites Chicago Reservations  |  Conf #RVS-CHI-20250312-49072", { indent: 10 })
    .moveDown(0.3);
  doc.fillColor("#000000");
  hr(doc);

  // ── Summary table ──────────────────────────────────────────────────────────
  doc.fontSize(11).font("Helvetica-Bold").text("Summary of Non-Refundable Payments Forfeited").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);

  const rows = [
    ["Flight — TAW 0482 (Economy Saver)",      "OKONWO-TAW-8821K",          "$801.50"],
    ["Hotel — Riverview Suites (4 nights)",     "RVS-CHI-20250312-49072",    "$756.00"],
  ];
  const colX = [60, 270, 445];
  doc.font("Helvetica-Bold").fontSize(9);
  doc.text("Description", colX[0], doc.y, { width: 200 });
  doc.text("Reference", colX[1], doc.y - doc.currentLineHeight(), { width: 165 });
  doc.text("Amount", colX[2], doc.y - doc.currentLineHeight(), { width: 90, align: "right" });
  doc.moveDown(0.3);
  hr(doc);

  doc.font("Helvetica").fontSize(9);
  for (const [desc, ref, amt] of rows) {
    const y = doc.y;
    doc.text(desc, colX[0], y, { width: 200 });
    doc.text(ref,  colX[1], y, { width: 165 });
    doc.text(amt,  colX[2], y, { width: 90, align: "right" });
    doc.moveDown(0.5);
  }
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(10)
    .text("TOTAL NON-REFUNDABLE LOSSES:", 60, doc.y, { width: 375 })
    .text("$1,557.50", colX[2], doc.y - doc.currentLineHeight(), { width: 90, align: "right" })
    .moveDown(1);

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("All bookings made in advance at non-refundable rates. Payment confirmation available from card issuer (Visa ****4821).", { align: "center" })
    .moveDown(0.3)
    .text("Compiled by: Amara N. Okonkwo  |  Claim Reference: Policy #OKW-TRVL-2019-004", { align: "center" });

  return save(doc, "evidence_04c_booking_confirmations.pdf");
}

// ─────────────────────────────────────────────────────────────────────────────
// POLICY 05 — LIFE (Nakamura)
// Required: certified death certificate + completed claimant statement + physician statement
// ─────────────────────────────────────────────────────────────────────────────

async function evidence_05a_death_certificate() {
  const doc = newDoc();

  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("STATE OF CALIFORNIA", { align: "center" });
  doc.font("Helvetica").fontSize(10).text("COUNTY OF SANTA CLARA", { align: "center" });
  doc.fontSize(18).font("Helvetica-Bold").fillColor("#000000").text("CERTIFICATE OF DEATH", { align: "center" }).moveDown(0.3);
  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("State File Number: 2025-SC-044219", { align: "center" }).moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Decedent Information").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Legal Name", "Kenji Hiroshi Nakamura");
  field(doc, "Date of Birth", "September 4, 1975");
  field(doc, "Date of Death", "March 15, 2025");
  field(doc, "Time of Death", "03:42 AM");
  field(doc, "Place of Death", "Valley Medical Center, 751 S. Bascom Avenue, San Jose, CA 95128");
  field(doc, "Residence", "2211 Almaden Road, San Jose, CA 95125");
  field(doc, "Marital Status", "Married");
  field(doc, "Spouse", "Yuki Nakamura (née Tanaka)");
  field(doc, "Sex", "Male");
  field(doc, "Age", "49");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Cause of Death").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Immediate Cause (a)", "Acute Myocardial Infarction");
  field(doc, "Underlying Cause (b)", "Hypertensive Heart Disease");
  field(doc, "Other Conditions", "Type 2 Diabetes Mellitus");
  field(doc, "Manner of Death", "Natural");
  field(doc, "Autopsy Performed", "No");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Certifying Physician").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Name", "Dr. Patricia Chen, MD");
  field(doc, "License Number", "CA-MD-A98721");
  field(doc, "Specialty", "Internal Medicine / Hospitalist");
  field(doc, "Certifying Date", "March 15, 2025");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Registrar Certification").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "County Registrar", "Santa Clara County Clerk-Recorder's Office");
  field(doc, "Registration Date", "March 19, 2025");
  field(doc, "Certified Copy Issued", "March 22, 2025");
  doc.moveDown(0.5);

  doc.font("Helvetica").fontSize(9).fillColor("#555555")
    .text("CERTIFIED TRUE COPY — This document is a true and exact reproduction of the official record filed with the Santa Clara County Clerk-Recorder.", { align: "center" })
    .moveDown(0.3).text("Unauthorized alteration of this document is a criminal offense under California Health & Safety Code § 103800.", { align: "center" });

  return save(doc, "evidence_05a_death_certificate.pdf");
}

async function evidence_05b_claimant_statement() {
  const doc = newDoc();

  doc.fontSize(16).font("Helvetica-Bold").text("LIFE INSURANCE CLAIMANT STATEMENT", { align: "center" }).moveDown(0.3);
  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("Complete all sections. This form must be signed and dated.", { align: "center" }).moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Section A — Policy Information").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Policy Number", "WLP-2025-NAKA-0082341");
  field(doc, "Insurance Company", "Nakamura Life Insurance Policy (Whole Life)");
  field(doc, "Face Value", "$250,000.00");
  field(doc, "Policy Holder (Deceased)", "Kenji Hiroshi Nakamura");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Section B — Claimant Information").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Claimant Name", "Yuki Nakamura");
  field(doc, "Relationship to Deceased", "Spouse — Primary Beneficiary");
  field(doc, "Date of Birth", "May 12, 1978");
  field(doc, "Address", "2211 Almaden Road, San Jose, CA 95125");
  field(doc, "Phone", "(408) 555-0219");
  field(doc, "Email", "yuki.nakamura@email.example");
  field(doc, "SSN (last 4)", "XXXX-XX-5571");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Section C — Death Information").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Date of Death", "March 15, 2025");
  field(doc, "Place of Death", "Valley Medical Center, San Jose, CA");
  field(doc, "Cause of Death", "Acute Myocardial Infarction (as certified on death certificate)");
  field(doc, "Was death accidental?", "No — natural causes");
  field(doc, "Was an autopsy performed?", "No");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Section D — Payment Instructions").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Payment Method", "Direct deposit — ACH");
  field(doc, "Bank Name", "Wells Fargo Bank, N.A.");
  field(doc, "Account Type", "Checking");
  field(doc, "Account Number (last 4)", "XXXX-7892");
  field(doc, "Routing Number", "121000248");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Section E — Declaration").moveDown(0.4);
  doc.font("Helvetica").fontSize(10).text(
    "I, Yuki Nakamura, hereby certify that the information provided in this statement is true and accurate " +
    "to the best of my knowledge and belief. I understand that any false or misleading statement may result " +
    "in forfeiture of benefits and may subject me to criminal prosecution."
  ).moveDown(0.8);

  doc.font("Helvetica").fontSize(10)
    .text("Claimant Signature: ___________________________  Date: March 25, 2025")
    .moveDown(0.4)
    .text("Notarized by: ___________________________  Notary Commission Expires: ___________");

  return save(doc, "evidence_05b_claimant_statement.pdf");
}

async function evidence_05c_physician_statement() {
  const doc = newDoc();

  doc.fontSize(16).font("Helvetica-Bold").text("VALLEY MEDICAL CENTER", { align: "center" }).moveDown(0.2);
  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("751 S. Bascom Avenue, San Jose, CA 95128  |  (408) 555-0300", { align: "center" }).moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  doc.fontSize(13).font("Helvetica-Bold").text("ATTENDING PHYSICIAN STATEMENT", { align: "center" }).moveDown(0.2);
  doc.fontSize(10).font("Helvetica").fillColor("#555555").text("For Life Insurance Claim Purposes", { align: "center" }).moveDown(1);
  doc.fillColor("#000000");
  hr(doc);

  field(doc, "Patient (Deceased)", "Kenji Hiroshi Nakamura  |  DOB: September 4, 1975  |  MRN: 4820931");
  field(doc, "Date of Death", "March 15, 2025  |  03:42 AM");
  field(doc, "Attending Physician", "Dr. Patricia Chen, MD — Internal Medicine / Hospitalist");
  field(doc, "Physician License", "CA-MD-A98721  |  NPI: 1720384956");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Clinical History").moveDown(0.4);
  doc.font("Helvetica").fontSize(10).text(
    "Mr. Nakamura was a 49-year-old male with a known history of hypertensive heart disease, Type 2 diabetes " +
    "mellitus (managed with oral agents), and mild dyslipidemia. He was transported by EMS to Valley Medical " +
    "Center ED on March 15, 2025 at 02:58 AM following a witnessed sudden cardiac event at his residence. " +
    "On arrival, patient was in ventricular fibrillation. Advanced cardiac life support was initiated immediately. " +
    "Despite sustained resuscitation efforts, return of spontaneous circulation was not achieved. Patient was " +
    "pronounced deceased at 03:42 AM on March 15, 2025."
  ).moveDown(0.6);

  doc.font("Helvetica-Bold").fontSize(11).text("Cause of Death").moveDown(0.4);
  doc.font("Helvetica").fontSize(10);
  field(doc, "Primary Cause", "Acute Myocardial Infarction");
  field(doc, "Contributing Condition", "Hypertensive Heart Disease");
  field(doc, "Manner", "Natural — no evidence of external injury, toxicology, or foul play");
  hr(doc);

  doc.font("Helvetica-Bold").fontSize(11).text("Physician Declaration").moveDown(0.4);
  doc.font("Helvetica").fontSize(10).text(
    "I certify that I was the attending physician and that the above information is, to the best of my " +
    "knowledge, a true and accurate account of the circumstances surrounding the patient's death."
  ).moveDown(0.8);

  doc.font("Helvetica").fontSize(10)
    .text("Signature: ___________________________")
    .moveDown(0.3).text("Dr. Patricia Chen, MD")
    .moveDown(0.3).text("Date: March 22, 2025");

  return save(doc, "evidence_05c_physician_statement.pdf");
}

// ─────────────────────────────────────────────────────────────────────────────
// Run all generators
// ─────────────────────────────────────────────────────────────────────────────

(async () => {
  console.log("Generating test evidence documents…\n");

  console.log("Policy 01 — Auto (Hartwell):");
  await evidence_01a_police_report();
  await evidence_01b_repair_estimate();

  console.log("\nPolicy 02 — Health (Reyes):");
  await evidence_02a_hospital_bill();
  await evidence_02b_discharge_summary();

  console.log("\nPolicy 03 — Property (Chan):");
  await evidence_03a_police_report();
  await evidence_03b_purchase_receipts();

  console.log("\nPolicy 04 — Travel (Okonkwo):");
  await evidence_04a_airline_confirmation();
  await evidence_04b_expense_receipts();
  await evidence_04c_booking_confirmations();

  console.log("\nPolicy 05 — Life (Nakamura):");
  await evidence_05a_death_certificate();
  await evidence_05b_claimant_statement();
  await evidence_05c_physician_statement();

  console.log(`
Done. 12 evidence files saved to test-documents/

How to use:
  1. New Claim → Policy + Description
  2. Upload the matching policy PDF
  3. Write a description (see below)
  4. When AI asks for proof, reply and attach the evidence PDF

  policy_01 → "My parked car was hit overnight and the driver fled. Rear bumper badly damaged."
               Attach: evidence_01a_police_report.pdf  +  evidence_01b_repair_estimate.pdf

  policy_02 → "I had an emergency appendectomy last month, 2-night hospital stay, total bill ~$17,000."
               Attach: evidence_02a_hospital_bill.pdf  +  evidence_02b_discharge_summary.pdf

  policy_03 → "My apartment was broken into while at work. Laptop and camera were stolen."
               Attach: evidence_03a_police_report.pdf  +  evidence_03b_purchase_receipts.pdf

  policy_04 → "My outbound flight was cancelled due to a storm. Missed hotel, booked emergency alternatives."
               Attach: evidence_04a_airline_confirmation.pdf  +  evidence_04b_expense_receipts.pdf
               If asked for original booking confirmations: evidence_04c_booking_confirmations.pdf

  policy_05 → "My husband Kenji passed away unexpectedly on March 15, 2025. I am the primary beneficiary."
               Attach: evidence_05a_death_certificate.pdf  +  evidence_05b_claimant_statement.pdf  +  evidence_05c_physician_statement.pdf
`);
})();
