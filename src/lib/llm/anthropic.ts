import Anthropic from "@anthropic-ai/sdk";
import { LLMConfig } from "./config";
import { ClaimExtractionResult, FraudScoreResult, PayoutResult, PolicyAssessmentResult } from "./types";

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

// ── Policy-based claim assessment ────────────────────────────────────────────

export function buildPolicyAssessmentPrompt(
  userDescription: string,
  conversationTurn: number,
  additionalContext?: string
): string {
  const forceAssessment =
    conversationTurn >= 2
      ? "\n\nIMPORTANT: You have already asked one clarifying question. You MUST now provide a final ASSESSMENT — do not ask another question."
      : "";

  return `You are an insurance claims specialist reviewing a new claim.

The claimant has provided their policy document above and written the following description of the incident:

<description>
${userDescription}
</description>
${additionalContext ? `\n<additional_evidence>\n${additionalContext}\n</additional_evidence>` : ""}

Follow these rules strictly:

RULE 1 — CHECK COVERAGE FIRST
If the incident is clearly NOT covered by the policy (e.g. excluded peril, lapsed policy, wrong claim type), return an ASSESSMENT with recommendation REJECT immediately.

RULE 2 — ASK FOR REQUIRED DOCUMENTS BEFORE ASSESSING
Read the policy carefully for mandatory submission requirements (e.g. "police report within 48 hours", "itemized hospital bill", "death certificate", "proof of purchase"). If ANY required document has NOT yet been provided in the conversation, you MUST return a QUESTION asking for it. Do NOT issue an ASSESSMENT simply because a required document is missing — ask for it instead.

RULE 3 — ASSESS ONLY WHEN YOU HAVE ENOUGH
Once all mandatory documents are present (or the claimant has explained why they cannot be provided), return an ASSESSMENT.${forceAssessment}

Return ONLY valid JSON — no markdown, no text outside the JSON.

To ask for a missing document:
{"type":"QUESTION","question":"...one specific, friendly request naming the exact document or information needed..."}

To issue a final decision:
{
  "type": "ASSESSMENT",
  "claimType": "AUTO|HEALTH|PROPERTY|LIFE|TRAVEL",
  "incidentDate": "YYYY-MM-DD or null",
  "amountRequested": 0.00,
  "claimantName": "name from policy or null",
  "claimantEmail": "email from policy or null",
  "claimantPhone": "phone number from policy or null",
  "fraudScore": 0,
  "reasoning": "concise explanation referencing policy terms and evidence provided",
  "recommendation": "APPROVE|FLAG|REJECT",
  "payoutEstimate": 0.00
}

Fraud scoring guide: 0–29 = low risk → APPROVE, 30–60 = medium risk → FLAG, 61–100 = high risk → REJECT.`;
}

export function parsePolicyAssessmentJSON(text: string): PolicyAssessmentResult {
  try {
    const json = text.match(/\{[\s\S]*\}/)?.[0] ?? "{}";
    const parsed = JSON.parse(json);
    if (parsed.type === "QUESTION") return { type: "QUESTION", question: parsed.question ?? "Please provide more information." };
    return { type: "ASSESSMENT", ...parsed };
  } catch {
    return {
      type: "ASSESSMENT",
      fraudScore: 50,
      reasoning: "Unable to parse AI response",
      recommendation: "FLAG",
    };
  }
}

export async function assessPolicyClaimAnthropic(
  config: LLMConfig,
  policyBase64: string,
  policyMimeType: string,
  userDescription: string,
  conversationTurn: number,
  additionalDocTexts: string[]
): Promise<PolicyAssessmentResult> {
  const client = getClient(config);
  const isPdf = policyMimeType === "application/pdf";

  const policyContent = isPdf
    ? ({ type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: policyBase64 } })
    : ({ type: "image" as const, source: { type: "base64" as const, media_type: policyMimeType as "image/jpeg" | "image/png" | "image/webp" | "image/gif", data: policyBase64 } });

  const additionalContext = additionalDocTexts.length > 0 ? additionalDocTexts.join("\n\n---\n\n") : undefined;

  const response = await client.messages.create({
    model: config.model,
    max_tokens: 1024,
    messages: [{
      role: "user",
      content: [
        policyContent,
        { type: "text", text: buildPolicyAssessmentPrompt(userDescription, conversationTurn, additionalContext) },
      ],
    }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";
  return parsePolicyAssessmentJSON(text);
}
