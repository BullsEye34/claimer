import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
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

    if (provider === Provider.GEMINI) {
      const key = apiKey || process.env.GOOGLE_API_KEY || "";
      if (!key) return NextResponse.json({ ok: false, message: "No API key provided" });
      const genAI = new GoogleGenerativeAI(key);
      const geminiModel = genAI.getGenerativeModel({ model: model || "gemini-2.0-flash" });
      await geminiModel.generateContent("ping");
      return NextResponse.json({
        ok: true,
        message: `Connected to Gemini (${model})`,
        models: ["gemini-2.0-flash", "gemini-2.5-pro", "gemini-1.5-pro", "gemini-1.5-flash"],
      });
    }

    // OpenAI-compatible local servers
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
