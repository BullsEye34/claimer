import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Provider } from "@prisma/client";

export async function GET() {
  const config = await prisma.lLMConfig.findUnique({ where: { id: "singleton" } });
  if (!config) {
    return NextResponse.json({
      provider: "CLAUDE",
      model: "claude-sonnet-4-6",
      baseUrl: null,
      apiKey: null,
    });
  }
  // Never return the actual API key value — just whether it's set
  return NextResponse.json({ ...config, apiKey: config.apiKey ? "***set***" : null });
}

export async function PUT(req: NextRequest) {
  const body = await req.json();
  const { provider, baseUrl, model, apiKey } = body as {
    provider: Provider;
    baseUrl?: string;
    model: string;
    apiKey?: string;
  };

  const config = await prisma.lLMConfig.upsert({
    where: { id: "singleton" },
    update: {
      provider,
      baseUrl: baseUrl ?? null,
      model,
      ...(apiKey && apiKey !== "***set***" ? { apiKey } : {}),
    },
    create: {
      id: "singleton",
      provider,
      baseUrl: baseUrl ?? null,
      model,
      apiKey: apiKey ?? null,
    },
  });

  return NextResponse.json({ ...config, apiKey: config.apiKey ? "***set***" : null });
}
