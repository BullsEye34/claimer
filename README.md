# Claimer

AI-powered insurance claims processing and fraud detection. Upload a policy or claim form, let the AI assess it, run the fraud rule engine, and route it to the right outcome — all in one pipeline.

---

## What it does

- **Two claim modes** — upload a completed claim form (staff), or upload your policy + describe the incident (customers and staff)
- **AI pipeline** — extracts structured data from PDFs, scores fraud risk 0–100, recommends approve / review / flag / reject
- **Fraud graph** — detects repeat claimants and links suspicious claims in an interactive network graph
- **Human-in-the-loop** — borderline claims go to `PENDING_REVIEW` for an adjuster to decide; AI can ask follow-up questions before ruling
- **Payout authorization** — approved claims still require a staff member to explicitly authorize the payout
- **Role-based access** — Customers, Agents, Managers, and Admins each see and can do different things
- **Pluggable AI** — Claude, Ollama, LM Studio, MLX (Apple Silicon), or any OpenAI-compatible endpoint

---

## Quick start

### Option A — Docker (everything in one command)

```bash
docker compose up --build
```

Then seed the database with demo data and test documents:

```bash
docker compose exec app npm run seed
```

App → http://localhost:3000  
MinIO console → http://localhost:9001 (minioadmin / minioadmin)

### Option B — Local dev

**Terminal 1 — infrastructure:**
```bash
docker compose up postgres redis minio
```

**Terminal 2 — app:**
```bash
npm install
npx prisma migrate dev
npm run seed
npm run dev
```

---

## Docker commands

### Standard Docker

| Action | Command |
|---|---|
| Start everything | `docker compose up --build` |
| Start in background | `docker compose up --build -d` |
| Stop (keep data) | `docker compose down` |
| Stop + wipe all data | `docker compose down -v` |
| Restart app only | `docker compose restart app` |
| View logs | `docker compose logs -f app` |

> **Warning:** `docker compose down -v` deletes all named volumes — you will lose your database, MinIO files, and Redis data. Re-run `npm run seed` after a clean restart.

### If Docker is installed outside your PATH (e.g. Docker.app on macOS)

**Normal restart (keeps data):**
```bash
PATH="/Volumes/Vamshi's SS/macOS Apps/Docker.app/Contents/Resources/bin:$PATH" \
  "/Volumes/Vamshi's SS/macOS Apps/Docker.app/Contents/Resources/bin/docker" compose down && \
PATH="/Volumes/Vamshi's SS/macOS Apps/Docker.app/Contents/Resources/bin:$PATH" \
  "/Volumes/Vamshi's SS/macOS Apps/Docker.app/Contents/Resources/bin/docker" compose up --build
```

**Clean restart (wipes all data):**
```bash
PATH="/Volumes/Vamshi's SS/macOS Apps/Docker.app/Contents/Resources/bin:$PATH" \
  "/Volumes/Vamshi's SS/macOS Apps/Docker.app/Contents/Resources/bin/docker" compose down -v && \
PATH="/Volumes/Vamshi's SS/macOS Apps/Docker.app/Contents/Resources/bin:$PATH" \
  "/Volumes/Vamshi's SS/macOS Apps/Docker.app/Contents/Resources/bin/docker" compose up --build
```

> After a clean restart, re-run `docker compose exec app npm run seed` to restore demo accounts and test claims.

---

## LLM providers

Configure in **Settings** → http://localhost:3000/settings

### Claude (recommended for best results)

Set your Anthropic API key in Settings. Supports native PDF analysis — no text extraction step needed.

### MLX — Apple Silicon local model

```bash
pipx install mlx-lm
mlx_lm.server --model mlx-community/Qwen2-VL-7B-Instruct-4bit --port 8080
```

Then in Settings: select **MLX**, base URL `http://localhost:8080/v1`, model name `mlx-community/Qwen2-VL-7B-Instruct-4bit`.

### Ollama

```bash
brew install ollama
ollama pull llama3.2-vision
ollama serve
```

Then in Settings: select **Ollama**, base URL `http://localhost:11434/v1`.

### LM Studio

Download from [lmstudio.ai](https://lmstudio.ai), load a model, start the Local Server.  
In Settings: select **LM Studio**, base URL `http://localhost:1234/v1`.

> **Note:** MLX, Ollama, and LM Studio are text-only — they cannot process images directly. For PDFs, the pipeline extracts text with `pdf-parse` first. For image uploads, the pipeline falls back gracefully.

---

## Demo accounts

| Username | Password | Role | Access |
|---|---|---|---|
| james.hartwell | demo123 | Customer | Own claims only (policy mode) |
| sofia.reyes | demo123 | Customer | Own claims only (policy mode) |
| amara.okonkwo | demo123 | Customer | Own claims only (policy mode) |
| sarah.chen | demo123 | Agent | All claims, fraud, analytics — no delete or override |
| mike.torres | demo123 | Agent | All claims, fraud, analytics — no delete or override |
| lisa.park | demo123 | Manager | Full access + delete + override AI decision |
| admin | admin123 | Admin | Full access |

---

## Claim flow

```
Submit
  └─ Mode 1 (claim form PDF)           Mode 2 (policy + description)
       │                                      │
       ▼                                      ▼
  PENDING ──► ANALYZING ──────────────────────────────────────────┐
                  │                                               │
         ┌────────┼────────────────────┐                          │
         ▼        ▼          ▼         ▼                          ▼
      APPROVED  PENDING_  FLAGGED  REJECTED              AWAITING_INFO
         │      REVIEW                                        │
    (staff     (adjuster                            (customer replies,
    authorizes  decides)                             re-queued)
    payout)
```

**Fraud score thresholds:**
- 0–34 → Approve
- 35–64 → Pending review (human adjuster)
- 65–80 → Flagged
- 81–100 → Rejected

---

## Pages

| Page | Who | Description |
|---|---|---|
| `/login` | Everyone | Login + demo account cards |
| `/` | Staff | Dashboard — KPIs, recent claims, fraud queue |
| `/claims` | All (filtered) | Claims list with status / type filters |
| `/claims/new` | All | Submit a claim (customers see policy mode only) |
| `/claims/[id]` | All (filtered) | Full claim detail — conversation, fraud score, adjuster tools |
| `/fraud` | Staff | Fraud network graph + high-risk queue |
| `/analytics` | Staff | Charts — claim volume, outcomes, fraud trends |
| `/settings` | All | LLM provider configuration |

---

## Test documents

Pre-generated PDFs are in `test-documents/`. Use them to demo different scenarios.

### Claim form PDFs (Mode 1 — upload as claim form)

| File | Scenario | Expected outcome |
|---|---|---|
| `01_auto_claim_thornton.pdf` | Rear-end collision, $4,340 | Approved |
| `02_health_claim_venkataraman.pdf` | Emergency appendectomy, $10,545 | Approved |
| `03_property_claim_hartmann.pdf` | Burst pipe, $26,525 | May be flagged (high amount) |
| `04_travel_claim_kowalski.pdf` | Fractured wrist abroad, $4,845 | Approved |
| `05_fraud_auto_slate_claim1.pdf` | Vague hit-and-run, no police report, $12,600 | Flagged / rejected |
| `06_fraud_property_slate_claim2.pdf` | Burglary 12 days later, same claimant, $24,650 | Rejected + repeat-claimant flag |
| `07_life_claim_kimura.pdf` | Death benefit, $500,000 | Pending review (high amount) |

**Fraud demo:** Submit `05` first, then `06` — they share the email `k.slate99@fastmail.example`. The rule engine fires a repeat-claimant flag and the fraud graph links both claims.

### Policy PDFs (Mode 2 — upload as insurance policy)

| File | Policy holder | Key evidence required |
|---|---|---|
| `policy_01_auto_hartwell.pdf` | James R. Hartwell | Police report + repair estimates |
| `policy_02_health_reyes.pdf` | Sofia M. Reyes | Hospital bill + discharge summary |
| `policy_03_property_chan.pdf` | James K. Chan | Police report + purchase receipts |
| `policy_04_travel_okonkwo.pdf` | Amara N. Okonkwo | Airline cancellation + expense receipts |
| `policy_05_life_nakamura.pdf` | Yuki Nakamura | Death certificate + claimant + physician statements |

### Evidence PDFs (attach as replies in Mode 2)

| File | For policy | Document |
|---|---|---|
| `evidence_01a_police_report.pdf` | Auto — Hartwell | Sheriff report |
| `evidence_01b_repair_estimate.pdf` | Auto — Hartwell | Repair estimate $2,135 |
| `evidence_02a_hospital_bill.pdf` | Health — Reyes | Hospital bill $17,565 |
| `evidence_02b_discharge_summary.pdf` | Health — Reyes | Discharge summary |
| `evidence_03a_police_report.pdf` | Property — Chan | SFPD burglary report |
| `evidence_03b_purchase_receipts.pdf` | Property — Chan | Apple/Adorama receipts $4,946 |
| `evidence_04a_airline_confirmation.pdf` | Travel — Okonkwo | Airline cancellation letter |
| `evidence_04b_expense_receipts.pdf` | Travel — Okonkwo | Hotel + meals $178 |
| `evidence_05a_death_certificate.pdf` | Life — Nakamura | Death certificate |
| `evidence_05b_claimant_statement.pdf` | Life — Nakamura | Claimant statement |
| `evidence_05c_physician_statement.pdf` | Life — Nakamura | Physician statement |

**Policy claim flow:**
1. New Claim → upload policy PDF + describe the incident → Submit
2. AI reads the policy, identifies missing required documents → status: `AWAITING_INFO`
3. Reply to the AI's question, attach the matching evidence PDF → Send Reply
4. AI re-analyzes → final decision: Approved / Pending review / Flagged / Rejected

---

## Regenerating test documents

```bash
npm run generate:test-docs                  # claim form PDFs
node scripts/generate-test-policies.js      # policy PDFs
node scripts/generate-test-evidence.js      # evidence PDFs
```

---

## Environment variables

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/insurtech
REDIS_URL=redis://localhost:6379
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=claims
ANTHROPIC_API_KEY=          # optional — can be set via Settings UI instead
```

---

## Architecture

```
Browser
  └─ Next.js 16 (App Router)
       ├─ Server Components → Prisma → PostgreSQL
       ├─ API Routes
       │    └─ POST /api/claims → BullMQ → Redis
       │                              └─ Worker (in-process)
       │                                   ├─ MinIO  (PDF / image storage)
       │                                   ├─ AI provider (Claude / MLX / Ollama / LM Studio)
       │                                   └─ Fraud rule engine + graph builder
       └─ Client Components → fetch() → API Routes
```

**Key libraries:** `bullmq` · `prisma` · `minio` · `@anthropic-ai/sdk` · `openai` · `pdf-parse` · `@xyflow/react` · `recharts`
