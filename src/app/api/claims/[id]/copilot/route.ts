import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLLMConfig } from "@/lib/llm/config";
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";

// ── GET: load persisted co-pilot history for a claim ─────────────────────────
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const messages = await prisma.copilotMessage.findMany({
    where: { claimId: id },
    orderBy: { createdAt: "asc" },
  });

  // Re-pair into { q, a } entries (USER followed by AI)
  const history: { q: string; a: string }[] = [];
  for (let i = 0; i < messages.length; i += 2) {
    const user = messages[i];
    const ai = messages[i + 1];
    if (user?.role === "USER") {
      history.push({ q: user.content, a: ai?.role === "AI" ? ai.content : "" });
    }
  }
  return NextResponse.json({ history });
}

// ── DELETE: erase all co-pilot messages for a claim ──────────────────────────
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.copilotMessage.deleteMany({ where: { claimId: id } });
  return NextResponse.json({ ok: true });
}

// ── POST: ask a question (streaming) + persist Q&A afterward ─────────────────
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { question } = await req.json() as { question: string };
  if (!question?.trim()) return NextResponse.json({ error: "Question required" }, { status: 400 });

  const claim = await prisma.claim.findUnique({
    where: { id },
    include: {
      claimant: true,
      fraudFlags: true,
      messages: { orderBy: { createdAt: "asc" } },
      auditLogs: { orderBy: { createdAt: "asc" } },
      sourceEdges: { include: { targetClaim: { include: { claimant: true } } } },
      targetEdges: { include: { sourceClaim: { include: { claimant: true } } } },
    },
  });

  if (!claim) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const relatedClaims = [
    ...claim.sourceEdges.map((e) => `  - ${e.targetClaim.claimant.name} (${e.reason})`),
    ...claim.targetEdges.map((e) => `  - ${e.sourceClaim.claimant.name} (${e.reason})`),
  ];

  const context = `
CLAIM SUMMARY
=============
ID: ${claim.id}
Claimant: ${claim.claimant.name} <${claim.claimant.email}>${claim.claimant.phone ? ` | ${claim.claimant.phone}` : ""}
Type: ${claim.type}${claim.isPolicyClaim ? " (Policy-based)" : " (Document upload)"}
Status: ${claim.status}
Fraud Score: ${claim.fraudScore !== null ? `${claim.fraudScore}/100` : "not scored"}
Amount Requested: ${claim.amountRequested !== null ? `$${claim.amountRequested}` : "unknown"}
Payout Estimate: ${claim.payoutEstimate !== null ? `$${claim.payoutEstimate}` : "none"}
Incident Date: ${claim.incidentDate ? new Date(claim.incidentDate).toLocaleDateString() : "unknown"}
Submitted: ${new Date(claim.createdAt).toLocaleString()}

FRAUD ASSESSMENT
================
${claim.fraudReasoning ?? "No assessment available."}

FRAUD FLAGS (${claim.fraudFlags.length})
============
${claim.fraudFlags.length === 0 ? "None" : claim.fraudFlags.map((f) => `  [${f.severity}] ${f.reason}`).join("\n")}

RELATED CLAIMS (fraud network)
===============================
${relatedClaims.length === 0 ? "None" : relatedClaims.join("\n")}

${claim.isPolicyClaim && claim.messages.length > 0 ? `
CONVERSATION HISTORY
====================
${claim.messages.map((m) => `[${m.role}] ${m.content}`).join("\n\n")}
` : claim.rawDescription ? `
CLAIM DESCRIPTION
=================
${claim.rawDescription}
` : ""}

AUDIT TRAIL
===========
${claim.auditLogs.length === 0 ? "No audit entries yet." : claim.auditLogs.map((a) => `  ${new Date(a.createdAt).toLocaleString()} — ${a.actor} — ${a.action}${a.fromStatus ? ` (${a.fromStatus} → ${a.toStatus})` : ""}${a.note ? `: ${a.note}` : ""}`).join("\n")}
`.trim();

  const systemPrompt = `You are an AI co-pilot assisting an insurance claims adjuster. You have full access to the claim data below and answer questions concisely and professionally. Be specific — cite fraud flags, scores, and conversation details when relevant. Never make up facts not present in the context.\n\n${context}`;

  const config = await getLLMConfig();
  const userMessage = question.trim();
  const encoder = new TextEncoder();

  // Helper: persist Q&A pair to DB (non-fatal, runs after stream closes)
  async function persistQA(answer: string) {
    try {
      await prisma.copilotMessage.createMany({
        data: [
          { claimId: id, role: "USER", content: userMessage },
          { claimId: id, role: "AI", content: answer },
        ],
      });
    } catch { /* non-fatal */ }
  }

  try {
    // ── Anthropic streaming ────────────────────────────────────────────────────
    if (config.provider === "CLAUDE") {
      const client = new Anthropic({ apiKey: config.apiKey ?? process.env.ANTHROPIC_API_KEY });

      const stream = new ReadableStream({
        async start(controller) {
          let fullText = "";
          try {
            const anthropicStream = client.messages.stream({
              model: config.model,
              max_tokens: 1024,
              system: systemPrompt,
              messages: [{ role: "user", content: userMessage }],
            });
            for await (const event of anthropicStream) {
              if (
                event.type === "content_block_delta" &&
                event.delta.type === "text_delta"
              ) {
                controller.enqueue(encoder.encode(event.delta.text));
                fullText += event.delta.text;
              }
            }
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            const errText = `\n\n[Error: ${msg}]`;
            controller.enqueue(encoder.encode(errText));
            fullText += errText;
          } finally {
            controller.close();
            await persistQA(fullText);
          }
        },
      });

      return new Response(stream, {
        headers: { "Content-Type": "text/plain; charset=utf-8", "X-Accel-Buffering": "no" },
      });
    }

    // ── Gemini streaming ───────────────────────────────────────────────────────
    if (config.provider === "GEMINI") {
      const apiKey = config.apiKey || process.env.GOOGLE_API_KEY || "";
      if (!apiKey) return NextResponse.json({ error: "Gemini API key is required. Set it in Settings." }, { status: 400 });

      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: config.model });

      const stream = new ReadableStream({
        async start(controller) {
          let fullText = "";
          try {
            const result = await model.generateContentStream(
              `${systemPrompt}\n\nAdjuster's question: ${userMessage}`
            );
            for await (const chunk of result.stream) {
              const text = chunk.text();
              if (text) {
                controller.enqueue(encoder.encode(text));
                fullText += text;
              }
            }
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            const errText = `\n\n[Error: ${msg}]`;
            controller.enqueue(encoder.encode(errText));
            fullText += errText;
          } finally {
            controller.close();
            await persistQA(fullText);
          }
        },
      });

      return new Response(stream, {
        headers: { "Content-Type": "text/plain; charset=utf-8", "X-Accel-Buffering": "no" },
      });
    }

    // ── OpenAI-compatible streaming (Ollama, MLX, LM Studio, Custom) ──────────
    const client = new OpenAI({
      apiKey: config.apiKey || "no-key-required",
      baseURL: config.baseUrl ?? "http://localhost:11434/v1",
    });

    const stream = new ReadableStream({
      async start(controller) {
        let fullText = "";
        try {
          const openaiStream = await client.chat.completions.create({
            model: config.model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userMessage },
            ],
            max_tokens: 1024,
            stream: true,
          });
          for await (const chunk of openaiStream) {
            const text = chunk.choices[0]?.delta?.content ?? "";
            if (text) {
              controller.enqueue(encoder.encode(text));
              fullText += text;
            }
          }
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          const errText = `\n\n[Error: ${msg}]`;
          controller.enqueue(encoder.encode(errText));
          fullText += errText;
        } finally {
          controller.close();
          await persistQA(fullText);
        }
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Accel-Buffering": "no" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `AI request failed: ${msg}` }, { status: 500 });
  }
}
