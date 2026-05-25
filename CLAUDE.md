@AGENTS.md

# InsurTech POC — Project Context

## What this is
An end-to-end insurance claims processing and fraud detection prototype. Built with Next.js 15 (App Router). The FE and BE live in the same Next.js app — API routes are the backend. A BullMQ worker runs in-process (same Node process as the Next.js server) in dev.

## Stack
- **Framework**: Next.js 15, App Router, TypeScript, Tailwind CSS
- **Database**: PostgreSQL via Prisma 7 (ORM). Prisma 7 no longer accepts `url` in `schema.prisma` — the DB URL is configured in `prisma.config.ts` via `datasource.url`.
- **Queue**: BullMQ + Redis (worker starts automatically in `src/lib/worker-init.ts`, called from `layout.tsx`)
- **File storage**: MinIO (S3-compatible). Bucket: `claims`. Files served at `http://localhost:9000/claims/<key>`
- **AI**: Pluggable — see LLM Provider System below
- **Network graph**: `@xyflow/react` (React Flow v12)
- **Charts**: `recharts`

## Running locally
```bash
# Infrastructure (Docker required):
docker compose up postgres redis minio -d

# OR via brew:
brew install postgresql redis minio/minio/minio && brew services start postgresql redis

# Migrations:
npx prisma migrate dev

# Dev server:
npm run dev
```

`docker compose up` starts everything including the Next.js app (port 3000).

## LLM Provider System
All AI calls go through `src/lib/llm/index.ts` — the rest of the app never imports from provider files directly.

```
src/lib/llm/
  index.ts          ← public API: extractClaimData(), scoreFraud(), estimatePayout()
  config.ts         ← reads LLMConfig from DB (singleton row), PROVIDER_DEFAULTS map
  types.ts          ← ClaimExtractionResult, FraudScoreResult, PayoutResult
  anthropic.ts      ← Claude implementation (uses @anthropic-ai/sdk)
  openai-compat.ts  ← Ollama / LM Studio / MLX / Custom (uses openai SDK, custom baseURL)
```

Provider config is stored in the `LLMConfig` table (single row, id = "singleton"). Editable at `/settings`. The `apiKey` field is never returned to the client — the API returns `"***set***"` if a key is saved.

**Providers and their default URLs:**
| Provider | Base URL | Notes |
|---|---|---|
| CLAUDE | — | Anthropic SDK, no URL needed |
| OLLAMA | http://localhost:11434/v1 | OpenAI-compat |
| LM_STUDIO | http://localhost:1234/v1 | OpenAI-compat |
| MLX | http://localhost:8080/v1 | OpenAI-compat, Apple Silicon, run with `mlx_lm.server` |
| CUSTOM | configurable | Any OpenAI-compat endpoint |

## Claim Analysis Pipeline
Triggered when a claim is created with a document, or via `POST /api/claims/[id]/analyze`.

```
1. Fetch document from MinIO → base64
2. AI: extractClaimData() — OCR + structured JSON extraction
3. Update claim with extracted fields
4. runRuleEngine() — 4 rules (repeat claimant, amount outlier, duplicate date, new claimant high amount)
5. Write FraudFlag rows
6. AI: scoreFraud() — reasoning over rule flags → score 0-100 + recommendation
7. AI: estimatePayout() — only if fraudScore < 70
8. Set final status: APPROVED / FLAGGED / REJECTED
9. buildFraudEdges() — links related claims for the network graph
```

Worker: `src/lib/queue.ts`. Started in: `src/lib/worker-init.ts`.

## Key Files
| File | Purpose |
|---|---|
| `prisma/schema.prisma` | Data models: Claimant, Claim, ClaimDocument, FraudFlag, FraudEdge, LLMConfig |
| `prisma.config.ts` | Prisma 7 config — DB URL goes here, not in schema |
| `src/lib/fraud-engine.ts` | Rule-based fraud flags + graph edge builder |
| `src/lib/minio.ts` | File upload helper, auto-creates bucket |
| `src/components/FraudGraph.tsx` | React Flow graph, fetches `/api/fraud/network` |
| `src/components/Nav.tsx` | Top nav — Dashboard, Claims, Fraud, Settings |
| `src/app/settings/page.tsx` | LLM provider switcher UI with Test Connection |

## API Routes
```
POST   /api/claims                    create claim + enqueue analysis job
GET    /api/claims?status=&type=      list claims
GET    /api/claims/[id]               claim detail with edges, flags, documents
PATCH  /api/claims/[id]               update status (adjuster decision)
POST   /api/claims/[id]/analyze       re-trigger analysis (clears old flags/edges first)
GET    /api/fraud/network             nodes + edges for React Flow graph
GET    /api/fraud/queue               flagged/analyzing claims ordered by risk
GET    /api/settings                  current LLM config (apiKey masked)
PUT    /api/settings                  save LLM config
POST   /api/settings/test-connection  ping provider and return available models
```

## Data Model Summary
```
Claimant → Claim (many) → ClaimDocument (many)
                        → FraudFlag (many)
                        → FraudEdge (source or target)
LLMConfig (singleton row, id = "singleton")
```

## Conventions
- Server components fetch directly from Prisma. Client components use `fetch()` to API routes.
- No `"use client"` in lib files — all lib is server-only.
- Claim detail page polls every 3s while status is PENDING or ANALYZING.
- `src/lib/utils.ts` has shared helpers: `formatCurrency`, `fraudScoreBg`, `statusColor`.
- Fraud score color thresholds: < 30 green, 30–60 yellow, > 60 red.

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

## Test Documents
Pre-generated PDFs in `test-documents/`. Regenerate with `npm run generate:test-docs` (script: `scripts/generate-test-docs.js`, uses `pdfkit`).

| File | Scenario | Expected Outcome |
|---|---|---|
| `01_auto_claim_thornton.pdf` | Rear-end collision, $4,340, full docs | Low fraud score → APPROVED |
| `02_health_claim_venkataraman.pdf` | Emergency appendectomy, $10,545 | Low fraud score → APPROVED |
| `03_property_claim_hartmann.pdf` | Burst pipe / water damage, $26,525 | Medium score (high amount) → may be FLAGGED |
| `04_travel_claim_kowalski.pdf` | Fractured wrist abroad, trip interruption, $4,845 | Low fraud score → APPROVED |
| `05_fraud_auto_slate_claim1.pdf` | Hit-and-run, vague, no police report, new claimant, $12,600 | High fraud score → FLAGGED/REJECTED |
| `06_fraud_property_slate_claim2.pdf` | Burglary 12 days after auto claim, same new claimant, $24,650 | High fraud score, repeat-claimant flag → REJECTED |
| `07_life_claim_kimura.pdf` | Death benefit, $500,000, full documentation | Low fraud score, high amount → adjuster review |

**Fraud test flow**: Submit `05` first, then `06` using the same email (`k.slate99@fastmail.example`). The rule engine will fire the repeat-claimant flag on `06`, and a FraudEdge will connect both claims in the network graph.
