import { GoogleGenerativeAI, Part } from "@google/generative-ai";
import type { LLMConfig } from "./config";
import type { ClaimExtractionResult, FraudScoreResult, PayoutResult, PolicyAssessmentResult } from "./types";
import {
  EXTRACTION_PROMPT,
  parseExtractionJSON,
  buildFraudPrompt,
  parseFraudJSON,
  buildPayoutPrompt,
  parsePayoutJSON,
  buildPolicyAssessmentPrompt,
  parsePolicyAssessmentJSON,
} from "./anthropic";

function getClient(config: LLMConfig) {
  const apiKey = config.apiKey || process.env.GOOGLE_API_KEY || "";
  if (!apiKey) throw new Error("Gemini API key is required. Set it in Settings or via GOOGLE_API_KEY env var.");
  return new GoogleGenerativeAI(apiKey);
}

async function generate(config: LLMConfig, parts: Part[], maxOutputTokens = 1024): Promise<string> {
  const genAI = getClient(config);
  const model = genAI.getGenerativeModel({
    model: config.model,
    generationConfig: { maxOutputTokens },
  });
  const result = await model.generateContent(parts);
  return result.response.text();
}

// ─── Claim extraction ─────────────────────────────────────────────────────────

export async function extractClaimDataGemini(
  config: LLMConfig,
  imageBase64: string,
  mimeType: string
): Promise<ClaimExtractionResult> {
  // Gemini natively supports both images and PDFs via inlineData
  const parts: Part[] = [
    {
      inlineData: {
        data: imageBase64,
        mimeType: mimeType as "application/pdf" | "image/jpeg" | "image/png" | "image/webp",
      },
    },
    { text: EXTRACTION_PROMPT },
  ];

  const text = await generate(config, parts);
  return parseExtractionJSON(text);
}

// ─── Fraud scoring ────────────────────────────────────────────────────────────

export async function scoreFraudGemini(
  config: LLMConfig,
  claimSummary: string,
  flags: string[]
): Promise<FraudScoreResult> {
  const text = await generate(config, [{ text: buildFraudPrompt(claimSummary, flags) }]);
  return parseFraudJSON(text);
}

// ─── Payout estimation ───────────────────────────────────────────────────────

export async function estimatePayoutGemini(
  config: LLMConfig,
  claimSummary: string
): Promise<PayoutResult> {
  const text = await generate(config, [{ text: buildPayoutPrompt(claimSummary) }]);
  return parsePayoutJSON(text);
}

// ─── Policy claim assessment ─────────────────────────────────────────────────

export async function assessPolicyClaimGemini(
  config: LLMConfig,
  policyBase64: string,
  policyMimeType: string,
  userDescription: string,
  conversationTurn: number,
  additionalDocTexts: string[]
): Promise<PolicyAssessmentResult> {
  const additionalContext = additionalDocTexts.filter(Boolean).join("\n\n---\n\n") || undefined;

  // Gemini doesn't support true pre-filling, but appending the partial JSON to the
  // prompt text strongly steers the model to complete a QUESTION response.
  const noEvidence = additionalDocTexts.length === 0;
  const prefill = conversationTurn === 0 && noEvidence
    ? '{"type":"QUESTION","question":"'
    : null;

  const basePrompt = buildPolicyAssessmentPrompt(userDescription, conversationTurn, additionalContext);
  const promptText = prefill
    ? `${basePrompt}\n\nBegin your response now:\n${prefill}`
    : basePrompt;

  // Gemini can read the policy PDF natively — no text extraction needed
  const parts: Part[] = [
    {
      inlineData: {
        data: policyBase64,
        mimeType: policyMimeType as "application/pdf" | "image/jpeg" | "image/png",
      },
    },
    { text: promptText },
  ];

  const raw = await generate(config, parts, 2048);
  // Reconstruct the full JSON string when prefill was used
  const text = prefill ? prefill + raw : raw;
  return parsePolicyAssessmentJSON(text);
}
