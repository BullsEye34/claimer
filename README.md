# InsurTech POC — Claims Processing & Fraud Detection

AI-powered insurance claims pipeline with fraud detection, built on Next.js 15.

## Quick Start

### Option A — Docker (everything in one command)

```bash
docker compose up
```

App: http://localhost:3000  
MinIO Console: http://localhost:9001 (minioadmin / minioadmin)

### Option B — Local dev (separate terminals)

**Terminal 1 — Infrastructure only:**
```bash
docker compose up postgres redis minio
```

**Terminal 2 — Next.js:**
```bash
npm install
npx prisma migrate dev
npm run dev
```

## LLM Providers

Configure in **Settings** (http://localhost:3000/settings):

| Provider | How to run |
|---|---|
| Claude | Set your Anthropic API key in Settings |
| Ollama | `brew install ollama && ollama pull llama3.2-vision && ollama serve` |
| LM Studio | Download from lmstudio.ai → Local Server → Start |
| MLX (Apple Silicon) | `pip install mlx-lm && mlx_lm.server --model mlx-community/Qwen2-VL-7B-Instruct-4bit` |

## Architecture

```
Upload → MinIO → BullMQ Job → Claude/Ollama/MLX
  → OCR extraction → Rule engine → AI fraud score → Payout estimate
  → Status update → Fraud graph edges
```

## Pages

- `/` — Dashboard with KPIs
- `/claims` — Claims list with filters
- `/claims/new` — Submit a new claim with document upload
- `/claims/[id]` — Claim detail with fraud score, flags, adjuster controls
- `/fraud` — Fraud network graph + high-risk queue
- `/settings` — LLM provider configuration
