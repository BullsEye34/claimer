import OpenAI from "openai";
import { LLMConfig } from "./config";
import {
  ClaimExtractionResult,
  FraudScoreResult,
  PayoutResult,
} from "./types";
import {
  EXTRACTION_PROMPT,
  parseExtractionJSON,
  buildFraudPrompt,
  parseFraudJSON,
  buildPayoutPrompt,
  parsePayoutJSON,
} from "./anthropic";

function getClient(config: LLMConfig) {
  return new OpenAI({
    baseURL: config.baseUrl ?? "http://localhost:11434/v1",
    // Local servers don't validate keys, but the SDK requires a non-empty string.
    apiKey: config.apiKey || "no-key-required",
  });
}

export async function extractClaimDataOpenAICompat(
  config: LLMConfig,
  imageBase64: string,
  mimeType: string
): Promise<ClaimExtractionResult> {
  const client = getClient(config);

  const response = await client.chat.completions.create({
    model: config.model,
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: `data:${mimeType};base64,${imageBase64}` },
          },
          { type: "text", text: EXTRACTION_PROMPT },
        ],
      },
    ],
  });

  const text = response.choices[0]?.message?.content ?? "";
  return parseExtractionJSON(text);
}

export async function scoreFraudOpenAICompat(
  config: LLMConfig,
  claimSummary: string,
  flags: string[]
): Promise<FraudScoreResult> {
  const client = getClient(config);

  const response = await client.chat.completions.create({
    model: config.model,
    max_tokens: 512,
    messages: [{ role: "user", content: buildFraudPrompt(claimSummary, flags) }],
  });

  const text = response.choices[0]?.message?.content ?? "";
  return parseFraudJSON(text);
}

export async function estimatePayoutOpenAICompat(
  config: LLMConfig,
  claimSummary: string
): Promise<PayoutResult> {
  const client = getClient(config);

  const response = await client.chat.completions.create({
    model: config.model,
    max_tokens: 256,
    messages: [{ role: "user", content: buildPayoutPrompt(claimSummary) }],
  });

  const text = response.choices[0]?.message?.content ?? "";
  return parsePayoutJSON(text);
}
