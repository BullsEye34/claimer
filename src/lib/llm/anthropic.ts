import Anthropic from "@anthropic-ai/sdk";
import { LLMConfig } from "./config";
import { ClaimExtractionResult, FraudScoreResult, PayoutResult } from "./types";

function getClient(config: LLMConfig) {
  return new Anthropic({ apiKey: config.apiKey ?? process.env.ANTHROPIC_API_KEY });
}

export async function extractClaimDataAnthropic(
  config: LLMConfig,
  imageBase64: string,
  mimeType: string
): Promise<ClaimExtractionResult> {
  const client = getClient(config);

  const isPdf = mimeType === "application/pdf";
  const documentContent = isPdf
    ? ({
        type: "document" as const,
        source: { type: "base64" as const, media_type: "application/pdf" as const, data: imageBase64 },
      })
    : ({
        type: "image" as const,
        source: {
          type: "base64" as const,
          media_type: mimeType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
          data: imageBase64,
        },
      });

  const response = await client.messages.create({
    model: config.model,
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: [documentContent, { type: "text", text: EXTRACTION_PROMPT }],
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";
  return parseExtractionJSON(text);
}

export async function scoreFraudAnthropic(
  config: LLMConfig,
  claimSummary: string,
  flags: string[]
): Promise<FraudScoreResult> {
  const client = getClient(config);

  const response = await client.messages.create({
    model: config.model,
    max_tokens: 512,
    messages: [
      {
        role: "user",
        content: buildFraudPrompt(claimSummary, flags),
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";
  return parseFraudJSON(text);
}

export async function estimatePayoutAnthropic(
  config: LLMConfig,
  claimSummary: string
): Promise<PayoutResult> {
  const client = getClient(config);

  const response = await client.messages.create({
    model: config.model,
    max_tokens: 256,
    messages: [{ role: "user", content: buildPayoutPrompt(claimSummary) }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";
  return parsePayoutJSON(text);
}

// Shared prompts and parsers
export const EXTRACTION_PROMPT = `Analyze this insurance claim document or image. Extract the following information and return ONLY valid JSON (no markdown):
{
  "claimType": "AUTO|HEALTH|PROPERTY|LIFE|TRAVEL",
  "incidentDate": "YYYY-MM-DD or null",
  "description": "brief description of the incident",
  "amountRequested": 0.00,
  "location": "city, state or null",
  "claimantName": "full name of the claimant or policyholder or null",
  "claimantEmail": "email address of the claimant or null",
  "claimantPhone": "phone number of the claimant or null",
  "policyNumber": "number or null",
  "confidence": 0.0
}`;

export function parseExtractionJSON(text: string): ClaimExtractionResult {
  try {
    const json = text.match(/\{[\s\S]*\}/)?.[0] ?? "{}";
    return JSON.parse(json);
  } catch {
    return { claimType: "PROPERTY", description: text, confidence: 0.3 };
  }
}

export function buildFraudPrompt(claimSummary: string, flags: string[]): string {
  return `You are an insurance fraud analyst. Based on the claim below and the rule-based flags detected, provide a fraud risk assessment.

Claim: ${claimSummary}
Rule-based flags: ${flags.length > 0 ? flags.join("; ") : "None"}

Return ONLY valid JSON:
{
  "score": 0-100,
  "reasoning": "concise explanation",
  "recommendation": "APPROVE|FLAG|REJECT"
}`;
}

export function parseFraudJSON(text: string): FraudScoreResult {
  try {
    const json = text.match(/\{[\s\S]*\}/)?.[0] ?? "{}";
    return JSON.parse(json);
  } catch {
    return { score: 50, reasoning: "Unable to parse AI response", recommendation: "FLAG" };
  }
}

export function buildPayoutPrompt(claimSummary: string): string {
  return `You are an insurance adjuster. Estimate a fair payout for this claim.

Claim: ${claimSummary}

Return ONLY valid JSON:
{
  "estimate": 0.00,
  "reasoning": "brief explanation",
  "confidence": 0.0
}`;
}

export function parsePayoutJSON(text: string): PayoutResult {
  try {
    const json = text.match(/\{[\s\S]*\}/)?.[0] ?? "{}";
    return JSON.parse(json);
  } catch {
    return { estimate: 0, reasoning: "Unable to parse AI response", confidence: 0 };
  }
}
