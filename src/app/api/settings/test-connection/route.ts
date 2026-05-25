import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { Provider } from "@prisma/client";

export async function POST(req: NextRequest) {
  const { provider, baseUrl, model, apiKey } = await req.json();

  try {
    if (provider === Provider.CLAUDE) {
      const client = new Anthropic({ apiKey: apiKey ?? process.env.ANTHROPIC_API_KEY });
      await client.messages.create({
        model,
        max_tokens: 10,
        messages: [{ role: "user", content: "ping" }],
      });
      return NextResponse.json({ ok: true, message: "Connected to Claude" });
    }

    // OpenAI-compatible — local servers don't need a real key, but the SDK
    // requires a non-empty string. Use "no-key-required" as a safe placeholder.
    const client = new OpenAI({ baseURL: baseUrl, apiKey: apiKey || "no-key-required" });
    const models = await client.models.list();
    const available = models.data.map((m) => m.id);
    const modelFound = available.some((m) => m.includes(model) || model.includes(m));

    return NextResponse.json({
      ok: true,
      message: `Connected. ${available.length} model(s) available.`,
      models: available.slice(0, 10),
      modelFound,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Connection failed";
    return NextResponse.json({ ok: false, message }, { status: 200 });
  }
}
