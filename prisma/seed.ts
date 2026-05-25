/**
 * Demo data seed.
 *
 * Local:  npm run seed
 * Docker: docker compose exec app npm run seed
 *
 * Idempotent — skips any document that already exists in the DB.
 * Uploads each test PDF to MinIO, creates the claim record, and queues analysis.
 */

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, ClaimType, ClaimStatus, UserRole } from "@prisma/client";
import * as Minio from "minio";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";

// Load .env when running outside Docker (Docker injects env vars directly).
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

// ── Prisma ────────────────────────────────────────────────────────────────────
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

// ── MinIO ─────────────────────────────────────────────────────────────────────
const minioClient = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT ?? "localhost",
  port: parseInt(process.env.MINIO_PORT ?? "9000"),
  useSSL: false,
  accessKey: process.env.MINIO_ACCESS_KEY ?? "minioadmin",
  secretKey: process.env.MINIO_SECRET_KEY ?? "minioadmin",
});
const BUCKET = process.env.MINIO_BUCKET ?? "claims";

// ── BullMQ ────────────────────────────────────────────────────────────────────
const redisConn = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});
const claimQueue = new Queue("claim-analysis", { connection: redisConn });

// ── Helpers ───────────────────────────────────────────────────────────────────
async function ensureBucket() {
  const exists = await minioClient.bucketExists(BUCKET);
  if (!exists) await minioClient.makeBucket(BUCKET);
}

async function uploadPdf(filePath: string, fileName: string): Promise<string> {
  const buffer = fs.readFileSync(filePath);
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  // Use a stable key so re-runs don't accumulate duplicate objects.
  const key = `seed-${safeName}`;
  await minioClient.putObject(BUCKET, key, buffer, buffer.length, {
    "Content-Type": "application/pdf",
  });
  const endpoint = process.env.MINIO_ENDPOINT ?? "localhost";
  const port = process.env.MINIO_PORT ?? "9000";
  return `http://${endpoint}:${port}/${BUCKET}/${key}`;
}

// ── User manifest ─────────────────────────────────────────────────────────────
const USERS = [
  // Customers — can submit & view their own claims
  { username: "james.hartwell",  password: "demo123",  name: "James R. Hartwell",  email: "james.hartwell@email.example",  role: UserRole.CUSTOMER },
  { username: "sofia.reyes",     password: "demo123",  name: "Sofia M. Reyes",     email: "sofia.reyes@email.example",     role: UserRole.CUSTOMER },
  { username: "amara.okonkwo",   password: "demo123",  name: "Amara N. Okonkwo",   email: "amara.okonkwo@email.example",   role: UserRole.CUSTOMER },
  // Agents — full visibility, no delete / no override
  { username: "sarah.chen",      password: "demo123",  name: "Sarah Chen",          email: "sarah.chen@insurtech.example",  role: UserRole.AGENT },
  { username: "mike.torres",     password: "demo123",  name: "Mike Torres",         email: "mike.torres@insurtech.example", role: UserRole.AGENT },
  // Manager — full visibility + delete + override AI
  { username: "lisa.park",       password: "demo123",  name: "Lisa Park",           email: "lisa.park@insurtech.example",   role: UserRole.MANAGER },
  // Admin — all permissions
  { username: "admin",           password: "admin123", name: "System Admin",        email: "admin@insurtech.example",       role: UserRole.ADMIN },
];

// ── Seed manifest ─────────────────────────────────────────────────────────────
const SEEDS = [
  {
    fileName: "01_auto_claim_thornton.pdf",
    claimType: ClaimType.AUTO,
    claimant: { name: "Marcus J. Thornton", email: "m.thornton@email.example", phone: "(415) 555-0183" },
  },
  {
    fileName: "02_health_claim_venkataraman.pdf",
    claimType: ClaimType.HEALTH,
    claimant: { name: "Priya Venkataraman", email: "p.venkataraman@techcorp.example", phone: "(512) 555-0274" },
  },
  {
    fileName: "03_property_claim_hartmann.pdf",
    claimType: ClaimType.PROPERTY,
    claimant: { name: "David Hartmann", email: "dhartmann@email.example", phone: "(737) 555-0091" },
  },
  {
    fileName: "04_travel_claim_kowalski.pdf",
    claimType: ClaimType.TRAVEL,
    claimant: { name: "Anya Kowalski", email: "a.kowalski@email.example", phone: "(312) 555-0442" },
  },
  {
    fileName: "05_fraud_auto_slate_claim1.pdf",
    claimType: ClaimType.AUTO,
    // Kevin Slate — submit 05 first, then 06 with the same email to trigger
    // the repeat-claimant fraud flag and the network graph edge.
    claimant: { name: "Kevin Slate", email: "k.slate99@fastmail.example", phone: "(702) 555-0817" },
  },
  {
    fileName: "06_fraud_property_slate_claim2.pdf",
    claimType: ClaimType.PROPERTY,
    claimant: { name: "Kevin Slate", email: "k.slate99@fastmail.example", phone: "(702) 555-0817" },
  },
  {
    fileName: "07_life_claim_kimura.pdf",
    claimType: ClaimType.LIFE,
    claimant: { name: "Linda Kimura", email: "l.kimura@email.example", phone: "(858) 555-0301" },
  },
];

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  const docsDir = path.resolve(process.cwd(), "test-documents");

  // ── Seed users ───────────────────────────────────────────────────────────────
  console.log("Seeding demo users…");
  for (const u of USERS) {
    await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: u,
    });
    console.log(`  ✓  ${u.role.padEnd(8)}  ${u.username}`);
  }
  console.log();

  if (!fs.existsSync(docsDir)) {
    console.warn("⚠️  test-documents/ not found — run: npm run generate:test-docs");
    return;
  }

  await ensureBucket();
  console.log("Seeding demo claims…\n");

  for (const seed of SEEDS) {
    const filePath = path.join(docsDir, seed.fileName);
    if (!fs.existsSync(filePath)) {
      console.log(`  ⚠️  ${seed.fileName} — file not found, skipping`);
      continue;
    }

    // Idempotency: skip if a document with this filename already exists.
    const existing = await prisma.claimDocument.findFirst({
      where: { fileName: seed.fileName },
    });
    if (existing) {
      console.log(`  →  ${seed.fileName} already seeded, skipping`);
      continue;
    }

    // Upsert claimant by email (Kevin Slate appears twice — same row reused).
    const claimant = await prisma.claimant.upsert({
      where: { email: seed.claimant.email },
      update: {},
      create: seed.claimant,
    });

    // Upload PDF to MinIO.
    const fileUrl = await uploadPdf(filePath, seed.fileName);

    // Create claim + document record.
    const claim = await prisma.claim.create({
      data: {
        claimantId: claimant.id,
        type: seed.claimType,
        status: ClaimStatus.PENDING,
        documents: {
          create: { fileName: seed.fileName, fileUrl, fileType: "application/pdf" },
        },
      },
    });

    // Queue analysis — picked up by the BullMQ worker running inside the app.
    await claimQueue.add("analyze", { claimId: claim.id });
    console.log(`  ✓  ${seed.fileName} → claim ${claim.id}`);
  }

  console.log("\nDone. Claims are queued for analysis.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await redisConn.quit();
  });
