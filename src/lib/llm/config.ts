import { prisma } from "@/lib/prisma";
import { Provider } from "@prisma/client";

export interface LLMConfig {
  provider: Provider;
  baseUrl?: string | null;
  model: string;
  apiKey?: string | null;
}

export const PROVIDER_DEFAULTS: Record<
  Provider,
  { baseUrl: string | null; model: string; label: string; hint: string }
> = {
  CLAUDE: {
    baseUrl: null,
    model: "claude-sonnet-4-6",
    label: "Claude (Anthropic)",
    hint: "Requires ANTHROPIC_API_KEY or key set in settings",
  },
  GEMINI: {
    baseUrl: null,
    model: "gemini-2.0-flash",
    label: "Gemini (Google)",
    hint: "Requires a Google AI API key — get one at aistudio.google.com",
  },
  OLLAMA: {
    baseUrl: "http://localhost:11434/v1",
    model: "llama3.2-vision",
    label: "Ollama",
    hint: "Run: ollama serve",
  },
  LM_STUDIO: {
    baseUrl: "http://localhost:1234/v1",
    model: "local-model",
    label: "LM Studio",
    hint: "Enable Local Server in LM Studio",
  },
  MLX: {
    baseUrl: "http://localhost:8080/v1",
    model: "mlx-community/Qwen2-VL-7B-Instruct-4bit",
    label: "MLX (Apple Silicon)",
    hint: "Run: mlx_lm.server --model <model>",
  },
  CUSTOM: {
    baseUrl: "http://localhost:8080/v1",
    model: "model-name",
    label: "Custom (OpenAI-compatible)",
    hint: "Any OpenAI-compatible endpoint",
  },
};

export async function getLLMConfig(): Promise<LLMConfig> {
  let config = await prisma.lLMConfig.findUnique({ where: { id: "singleton" } });

  if (!config) {
    config = await prisma.lLMConfig.create({
      data: {
        id: "singleton",
        provider: Provider.CLAUDE,
        model: "claude-sonnet-4-6",
        apiKey: process.env.ANTHROPIC_API_KEY ?? null,
      },
    });
  }

  return {
    provider: config.provider,
    baseUrl: config.baseUrl,
    model: config.model,
    apiKey: config.apiKey ?? process.env.ANTHROPIC_API_KEY ?? null,
  };
}
