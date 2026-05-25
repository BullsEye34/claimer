@AGENTS.md

# Claimer — Project Context

## What this is
An end-to-end insurance claims processing and fraud detection prototype named **Claimer**. Built with Next.js 15 (App Router). The FE and BE live in the same Next.js app — API routes are the backend. A BullMQ worker runs in-process (same Node process as the Next.js server) in dev.

## Stack
- **Framework**: Next.js 16, App Router, TypeScript, Tailwind CSS
- **Database**: PostgreSQL via Prisma 7 (ORM). Prisma 7 no longer accepts `url` in `schema.prisma` — the DB URL is configured in `prisma.config.ts` via `datasource.url`.
- **Queue**: BullMQ + Redis (worker starts automatically in `src/lib/worker-init.ts`, called from `layout.tsx`)
- **File storage**: MinIO (S3-compatible). Bucket: `claims`. Files served through the Next.js proxy at `/api/documents/[id]` (browser cannot reach internal Docker hostname `minio:9000` directly)
- **AI**: Pluggable — see LLM Provider System below
- **PDF text extraction**: `pdf-parse` v2 (class API: `new PDFParse({ data: buffer }).getText()`). Listed in `serverExternalPackages` in `next.config.ts` to avoid bundling.
- **Network graph**: `@xyflow/react` (React Flow v12)
- **Charts**: `recharts`

## Running locally
```bash
# Infrastructure (Docker required):
docker compose up postgres redis minio -d

# Migrations:
npx prisma migrate dev

# Seed demo data (uploads test PDFs to MinIO, creates claims):
npm run seed

# Dev server:
npm run dev
```

`docker compose up` starts everything including the Next.js app (port 3000).
⚠ Use `docker compose down` (NOT `down -v`) for normal stops — `-v` wipes named volumes and deletes all data.

## Auth & RBAC
Cookie-based session auth (`auth-session` HttpOnly cookie, base64-encoded JSON). No library — plain POC implementation.

**Roles and permissions:**

| Role | Claims | Fraud / Analytics | Adjuster Decision | Override AI | Delete Claim | Payout Auth |
|---|---|---|---|---|---|---|
| CUSTOMER | Own claims only (policy mode only for new) | ✗ | ✗ | ✗ | ✗ | ✗ |
| AGENT | All claims | ✓ | ✓ | ✗ | ✗ | ✓ |
| MANAGER | All claims | ✓ | ✓ | ✓ | ✓ | ✓ |
| ADMIN | All claims | ✓ | ✓ | ✓ | ✓ | ✓ |

**Key files:**
- `src/lib/auth.ts` — `getSession()`, `canOverride()`, `canDelete()`, `serializeSession()`
- `src/proxy.ts` — route-level auth guard (Next.js proxy, Node runtime — `Buffer` available)
- `src/components/UserContext.tsx` — `UserProvider` + `useUser()` for client components
- `src/app/login/page.tsx` — login form + demo account cards
- `src/app/api/auth/login/route.ts` — sets `auth-session` cookie
- `src/app/api/auth/logout/route.ts` — clears cookie

**Important**: After login, redirect with `window.location.href` (not `router.push()`) so the root layout re-runs on the server and picks up the new session cookie.

**Demo accounts** (seeded via `npm run seed`):

| Username | Password | Role |
|---|---|---|
| james.hartwell | demo123 | CUSTOMER |
| sofia.reyes | demo123 | CUSTOMER |
| amara.okonkwo | demo123 | CUSTOMER |
| sarah.chen | demo123 | AGENT |
| mike.torres | demo123 | AGENT |
| lisa.park | demo123 | MANAGER |
| admin | admin123 | ADMIN |

## LLM Provider System
All AI calls go through `src/lib/llm/index.ts` — the rest of the app never imports from provider files directly.

```
src/lib/llm/
  index.ts          ← public API: extractClaimData(), scoreFraud(), estimatePayout(), assessPolicyClaim()
  config.ts         ← reads LLMConfig from DB (singleton row), PROVIDER_DEFAULTS map
  types.ts          ← ClaimExtractionResult, FraudScoreResult, PayoutResult, PolicyAssessmentResult
  anthropic.ts      ← Claude implementation (uses @anthropic-ai/sdk); native PDF document support
  openai-compat.ts  ← Ollama / LM Studio / MLX / Custom (uses openai SDK, custom baseURL); text-only models use pdf-parse for extraction
```

Provider config is stored in the `LLMConfig` table (single row, id = "singleton"). Editable at `/settings`. The `apiKey` field is never returned to the client — the API returns `"***set***"` if a key is saved.

**Providers and their default URLs:**
| Provider | Base URL | Notes |
|---|---|---|
| CLAUDE | — | Anthropic SDK, native PDF support |
| OLLAMA | http://localhost:11434/v1 | OpenAI-compat; text-only, uses pdf-parse |
| LM_STUDIO | http://localhost:1234/v1 | OpenAI-compat; text-only, uses pdf-parse |
| MLX | http://localhost:8080/v1 | OpenAI-compat, Apple Silicon, run with `mlx_lm.server`; text-only |
| CUSTOM | configurable | Any OpenAI-compat endpoint |

**Local model note**: MLX/Ollama/LM Studio are text-only — they cannot accept image_url content. For PDFs, the worker extracts text with `pdf-parse` and sends it as a text prompt. For image uploads (JPEG/PNG) the standard pipeline falls back gracefully.

## Claim Submission Modes

### Mode 1 — Claim Form (Document Upload) — Staff only
Staff uploads a completed claim form (PDF or image). AI extracts all structured data automatically — claimant name, email, phone, claim type, incident date, amount. No manual fields required.

**Placeholder claimant pattern**: On submission, a placeholder claimant (`pending-<uuid>@placeholder.internal`) is created immediately. The worker extracts the real email from the PDF and either updates the placeholder or re-links the claim to an existing claimant (enabling repeat-claimant fraud detection).

### Mode 2 — Policy + Description (AI-Assisted Review) — All users
User uploads their insurance policy PDF and describes the incident in a text field. The AI reads the policy, checks for mandatory evidence requirements, and either:
- Asks for a specific missing document (`AWAITING_INFO` status) — up to 1 question before forcing a final decision
- Issues a full fraud assessment once sufficient evidence is provided

**Critical prompt rule**: The AI must ask for required documents (QUESTION) rather than flagging for missing evidence. The prompt explicitly forbids issuing an ASSESSMENT when mandatory documents are absent.

Customers are locked to Mode 2 only — the mode toggle is hidden for CUSTOMER role.

## Claim Analysis Pipeline

### Standard pipeline (Mode 1)
```
1. Fetch document from MinIO → base64
2. AI: extractClaimData() — OCR + structured JSON extraction (incl. claimantEmail, claimantPhone)
3. Update claim + merge/reassign claimant by extracted email
4. runRuleEngine() — 4 rules (repeat claimant, amount outlier, duplicate date, new claimant high amount)
5. Write FraudFlag rows
6. AI: scoreFraud() — reasoning over rule flags → score 0-100 + recommendation (APPROVE|REVIEW|FLAG|REJECT)
7. AI: estimatePayout() — only if recommendation is APPROVE or REVIEW
8. Set final status: APPROVED / PENDING_REVIEW / FLAGGED / REJECTED
9. buildFraudEdges() — links related claims for the network graph
```

### Policy pipeline (Mode 2)
```
1. Fetch policy document from MinIO
2. Load full ClaimMessage conversation history
3. Extract text from any evidence files attached in USER messages (pdf-parse)
4. AI: assessPolicyClaim() → PolicyAssessmentResult (QUESTION | ASSESSMENT)
5a. If QUESTION: save ASSISTANT message, set AWAITING_INFO, return — wait for user reply
5b. If ASSESSMENT (or turn >= 2): update claim fields + claimant, run rule engine, save final status, build fraud edges
```

Worker: `src/lib/queue.ts`. Started in: `src/lib/worker-init.ts`.

Reply endpoint (`POST /api/claims/[id]/reply`): saves user message + optional file, resets status to PENDING, re-queues for analysis.
**Reply is allowed when**: `AWAITING_INFO` | `PENDING_REVIEW` | (`FLAGGED` or `REJECTED` and `isPolicyClaim`)

## Claim Status Flow

```
PENDING → ANALYZING → APPROVED       (low risk, payout estimate set)
                    → PENDING_REVIEW  (borderline score 35–64, awaits human adjuster)
                    → FLAGGED         (high risk 65–80)
                    → REJECTED        (very high risk 81–100)
                    → AWAITING_INFO   (policy claims: AI needs more evidence)
```

**Payout authorization**: APPROVED claims have a `payoutApproved` boolean. Staff must explicitly click "Authorize Payout" before the payout is considered confirmed. Customers see "Approved — payout pending" vs "Approved — payout authorized" in the list and detail views.

**AI fraud score thresholds**: 0–34 → APPROVE · 35–64 → REVIEW (PENDING_REVIEW) · 65–80 → FLAG · 81–100 → REJECT

## Key Files
| File | Purpose |
|---|---|
| `prisma/schema.prisma` | Data models — see Data Model section below |
| `prisma.config.ts` | Prisma 7 config — DB URL goes here, not in schema |
| `prisma/seed.ts` | Idempotent seed — uploads test PDFs to MinIO, creates demo users + claims |
| `src/lib/auth.ts` | Cookie session helpers, role permission functions |
| `src/proxy.ts` | Next.js proxy (auth guard, replaces deprecated `middleware.ts`) |
| `src/lib/fraud-engine.ts` | Rule-based fraud flags + graph edge builder |
| `src/lib/minio.ts` | File upload + download helpers, auto-creates bucket |
| `src/lib/queue.ts` | BullMQ worker — both standard and policy pipelines |
| `src/components/UserContext.tsx` | React context for passing auth user server → client |
| `src/components/FraudGraph.tsx` | React Flow graph, fetches `/api/fraud/network` |
| `src/components/Nav.tsx` | Top nav — role-aware links, user badge, sign out |
| `src/app/settings/page.tsx` | LLM provider switcher UI with Test Connection |
| `src/app/claims/new/page.tsx` | Two-mode claim submission (Mode 2 only for customers) |
| `src/app/claims/[id]/page.tsx` | Claim detail — conversation thread, fraud assessment, payout auth, override/delete UI |

## API Routes
```
POST   /api/claims                    create claim + enqueue analysis job
GET    /api/claims?status=&type=      list claims (customers see own claims only)
GET    /api/claims/[id]               claim detail with edges, flags, documents, messages
PATCH  /api/claims/[id]               update status / override / authorize payout
DELETE /api/claims/[id]               delete claim + all related records (Manager/Admin only)
POST   /api/claims/[id]/analyze       re-trigger analysis (clears old flags/edges first)
POST   /api/claims/[id]/reply         save user reply + optional file, re-queue for analysis
GET    /api/documents/[id]            MinIO proxy — serves files inline (Content-Disposition: inline)
GET    /api/fraud/network             nodes + edges for React Flow graph
GET    /api/fraud/queue               flagged/analyzing claims ordered by risk
GET    /api/settings                  current LLM config (apiKey masked)
PUT    /api/settings                  save LLM config
POST   /api/settings/test-connection  ping provider and return available models
POST   /api/auth/login                authenticate + set session cookie
POST   /api/auth/logout               clear session cookie
```

## Data Model Summary
```
User → Claim (many, "SubmittedBy")
Claimant → Claim (many) → ClaimDocument (many)
                        → FraudFlag (many)
                        → FraudEdge (source or target)
                        → ClaimMessage (many, onDelete: Cascade)
                        → AuditLog (many)
LLMConfig (singleton row, id = "singleton")
```

**Claim statuses**: `PENDING` → `ANALYZING` → `APPROVED | PENDING_REVIEW | FLAGGED | REJECTED | AWAITING_INFO`
**ClaimMessage roles**: `USER | ASSISTANT`
**`isPolicyClaim: Boolean`** — distinguishes Mode 1 vs Mode 2 claims
**Payout fields**: `payoutApproved: Boolean`, `payoutApprovedAt: DateTime?`, `payoutApprovedBy: String?`
**User roles**: `CUSTOMER | AGENT | MANAGER | ADMIN`

## Claim Detail Page Features
- Conversation thread (policy claims only) — USER messages in gray, ASSISTANT in purple; "Thinking…" spinner while ANALYZING
- Reply form shown for: `AWAITING_INFO` (policy), `PENDING_REVIEW` (all), `FLAGGED`/`REJECTED` (policy only)
- Non-policy claims in `PENDING_REVIEW` show a standalone reply form outside the conversation thread
- PDFs rendered inline via `<iframe src="/api/documents/[id]">` (700px); images via `<img>`
- **Adjuster Decision panel**: shown for `PENDING_REVIEW`, `FLAGGED`, `ANALYZING` — Approve / Flag / Reject buttons
- **Payout authorization**: staff see "Authorize Payout" button for APPROVED + !payoutApproved
- **Status override** (Manager/Admin, terminal statuses only): friction modal requiring: new status + 40-char justification + adjuster checkbox
- **Delete claim** (Manager/Admin only): inline red confirmation bar → `DELETE /api/claims/[id]`
- **AI Co-pilot**: staff-only streaming Q&A panel about the claim
- **Audit trail**: hidden from customers; actor badge handles AI / SYSTEM / named adjuster

## Conventions
- Server components fetch directly from Prisma. Client components use `fetch()` to API routes.
- No `"use client"` in lib files — all lib is server-only.
- Claim detail page polls every 3s while status is `PENDING` or `ANALYZING`.
- `src/lib/utils.ts` has shared helpers: `formatCurrency`, `fraudScoreBg`, `statusColor`, `claimStatusLabel`.
- Fraud score color thresholds: < 30 green, 30–60 yellow, > 60 red.
- `statusColor` covers: `PENDING_REVIEW: "bg-orange-100 text-orange-800"`, `AWAITING_INFO: "bg-purple-100 text-purple-700"`.
- Claims list uses `claimStatusLabel(status, payoutApproved)` for human-readable status badges.

## Environment Variables
```
DATABASE_URL       postgresql://postgres:postgres@localhost:5432/insurtech
REDIS_URL          redis://localhost:6379
MINIO_ENDPOINT     localhost
MINIO_PORT         9000
MINIO_ACCESS_KEY   minioadmin
MINIO_SECRET_KEY   minioadmin
MINIO_BUCKET       claims
ANTHROPIC_API_KEY  (optional — can also be set via Settings UI)
```

## Docker
`docker-compose.yml` runs: app (port 3000), postgres (5432), redis (6379), minio (9000 + 9001 console).
MinIO console: http://localhost:9001 — login: minioadmin / minioadmin.
`test-documents/` is mounted as a volume so the seed script can read PDFs inside the container.

## Test Documents
Pre-generated PDFs in `test-documents/`. Regenerate scripts:
- `npm run generate:test-docs` — claim form PDFs (scripts/generate-test-docs.js)
- `node scripts/generate-test-policies.js` — policy PDFs
- `node scripts/generate-test-evidence.js` — evidence PDFs

### Claim Form PDFs (Mode 1)
| File | Scenario | Expected Outcome |
|---|---|---|
| `01_auto_claim_thornton.pdf` | Rear-end collision, $4,340, full docs | Low fraud score → APPROVED |
| `02_health_claim_venkataraman.pdf` | Emergency appendectomy, $10,545 | Low fraud score → APPROVED |
| `03_property_claim_hartmann.pdf` | Burst pipe / water damage, $26,525 | Medium score (high amount) → may be FLAGGED |
| `04_travel_claim_kowalski.pdf` | Fractured wrist abroad, trip interruption, $4,845 | Low fraud score → APPROVED |
| `05_fraud_auto_slate_claim1.pdf` | Hit-and-run, vague, no police report, new claimant, $12,600 | High fraud score → FLAGGED/REJECTED |
| `06_fraud_property_slate_claim2.pdf` | Burglary 12 days after auto claim, same new claimant, $24,650 | High fraud score, repeat-claimant flag → REJECTED |
| `07_life_claim_kimura.pdf` | Death benefit, $500,000, full documentation | Low fraud score, high amount → adjuster review |

**Fraud test flow**: Submit `05` first, then `06` (same email `k.slate99@fastmail.example`). Rule engine fires repeat-claimant flag on `06`; FraudEdge connects both in the network graph.

### Policy PDFs (Mode 2)
| File | Policy Holder | Required Evidence |
|---|---|---|
| `policy_01_auto_hartwell.pdf` | James R. Hartwell | Police report within 24h (hit-and-run) + 3 repair estimates if >$2k |
| `policy_02_health_reyes.pdf` | Sofia M. Reyes | Itemized hospital bill + physician discharge summary; prior-auth for elective surgery >$5k |
| `policy_03_property_chan.pdf` | James K. Chan | Police report within 48h + proof of purchase for items >$500 + serial numbers |
| `policy_04_travel_okonkwo.pdf` | Amara N. Okonkwo | Official airline written cancellation confirmation + receipts for extra expenses |
| `policy_05_life_nakamura.pdf` | Yuki Nakamura | Certified death certificate + claimant statement + physician statement |

### Evidence PDFs (to attach as replies in Mode 2)
| File | Matches Policy | Document Type |
|---|---|---|
| `evidence_01a_police_report.pdf` | Auto — Hartwell | Riverside County Sheriff report RSO-2025-044871 |
| `evidence_01b_repair_estimate.pdf` | Auto — Hartwell | Valley Auto Body itemized estimate — $2,135.50 |
| `evidence_02a_hospital_bill.pdf` | Health — Reyes | St. Augustine Medical Center itemized bill — $17,565.00 |
| `evidence_02b_discharge_summary.pdf` | Health — Reyes | Dr. Marcus Webb signed discharge summary |
| `evidence_03a_police_report.pdf` | Property — Chan | SFPD burglary report SFPD-2025-BR-19482, within 48h, serial numbers listed |
| `evidence_03b_purchase_receipts.pdf` | Property — Chan | Apple/Adorama/B&H receipts for MacBook + Sony camera — $4,946.00 |
| `evidence_04a_airline_confirmation.pdf` | Travel — Okonkwo | Transatlantic Airways official cancellation letter, storm advisory |
| `evidence_04b_expense_receipts.pdf` | Travel — Okonkwo | Hotel + meals + transport during 48h delay — $178.85 |
| `evidence_05a_death_certificate.pdf` | Life — Nakamura | Santa Clara County certified death certificate — Kenji Nakamura, March 15 2025 |
| `evidence_05b_claimant_statement.pdf` | Life — Nakamura | Completed claimant statement — Yuki Nakamura, primary beneficiary |
| `evidence_05c_physician_statement.pdf` | Life — Nakamura | Dr. Patricia Chen attending physician statement |

**Policy claim test flow (Mode 2)**:
1. New Claim → Policy + Description → upload policy PDF + write description → Submit
2. AI reads policy, identifies missing mandatory documents → status becomes `AWAITING_INFO`
3. Reply to the AI's question, attach the matching evidence PDF → Send Reply
4. AI re-analyzes with the evidence → final APPROVED / PENDING_REVIEW / FLAGGED / REJECTED
