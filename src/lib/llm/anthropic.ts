import Anthropic from "@anthropic-ai/sdk";
import type { MessageParam } from "@anthropic-ai/sdk/resources/messages/messages";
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

Recommendation guide:
- APPROVE  → score 0–34: clean claim, no significant concerns
- REVIEW   → score 35–64: borderline — some concerns but not conclusive; requires human adjuster review
- FLAG     → score 65–80: multiple suspicious indicators; hold for fraud investigation
- REJECT   → score 81–100: high-confidence fraud or clear policy violation

Return ONLY valid JSON:
{
  "score": 0-100,
  "reasoning": "concise explanation",
  "recommendation": "APPROVE|REVIEW|FLAG|REJECT"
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
  // Turn 0 = first message, no prior AI questions → may ask for missing docs.
  // Turn >= 1 = AI already asked (or a prior assessment ran) → must assess now.
  const isFirstTurn = conversationTurn === 0;

  const evidenceSummary = additionalContext
    ? `CLAIMANT-SUBMITTED EVIDENCE (separate from the policy):\n${additionalContext}`
    : `CLAIMANT-SUBMITTED EVIDENCE (separate from the policy): NONE`;

  return `You are an insurance claims processor reviewing a policy claim.

The PDF attached to this message is the INSURANCE POLICY CONTRACT — it defines coverage terms, exclusions, and required evidence. It is the insurer's on-file copy, NOT evidence submitted by the claimant.

CLAIMANT'S DESCRIPTION:
${userDescription}

${evidenceSummary}

RULES:
1. The claimant's text description is not a supporting document.
2. If evidence says NONE, zero evidence files were submitted.
3. Do not invent or assume any evidence not explicitly listed above.
4. If the policy lists "original policy document" as required evidence, treat it as already satisfied (the insurer has it on file). Focus on all OTHER required evidence items.

${isFirstTurn ? `TASK — First contact (no prior AI question has been sent yet):
• Read the policy and identify what evidence is required for this claim type.
• Check each required item against the evidence listed above.
• If ANY required evidence item is missing → output a QUESTION requesting the most critical one.
  Do NOT output ASSESSMENT when evidence is missing. "No evidence submitted" = ask for it, don't reject.
• Only output ASSESSMENT if the incident is excluded from coverage, or all required evidence is confirmed present.`
: `TASK — Follow-up (a prior question or assessment has already been issued):
• Issue a final ASSESSMENT based on the policy and all information provided so far.
• Do not ask another question.`}

Output ONLY valid JSON — no markdown fences, no explanation outside the JSON:

To request missing evidence:
{"type":"QUESTION","question":"<specific, friendly request naming the exact document and the policy clause requiring it>"}

To issue a final decision:
{"type":"ASSESSMENT","claimType":"AUTO|HEALTH|PROPERTY|LIFE|TRAVEL","incidentDate":"YYYY-MM-DD or null","amountRequested":0,"claimantName":"full name or null","claimantEmail":"email or null","claimantPhone":"phone or null","fraudScore":0,"reasoning":"cite policy terms and evidence present/absent","recommendation":"APPROVE|REVIEW|FLAG|REJECT","payoutEstimate":0}

Fraud score thresholds: 0–29 = APPROVE · 30–60 = REVIEW (needs adjuster) · 61–80 = FLAG · 81–100 = REJECT`;
}

export function parsePolicyAssessmentJSON(text: string): PolicyAssessmentResult {
  // Find the last '{' in the response — the decision JSON is always the final object,
  // even if the model outputs preamble text before it.
  const lastBrace = text.lastIndexOf("{");
  if (lastBrace >= 0) {
    // Walk forward from that brace to find the matching closing '}'
    let depth = 0, end = -1;
    for (let i = lastBrace; i < text.length; i++) {
      if (text[i] === "{") depth++;
      else if (text[i] === "}") { depth--; if (depth === 0) { end = i; break; } }
    }
    const candidate = end >= 0 ? text.slice(lastBrace, end + 1) : text.slice(lastBrace);
    try {
      const parsed = JSON.parse(candidate);
      if (parsed.type === "QUESTION") {
        return { type: "QUESTION", question: parsed.question ?? "Please provide more information." };
      }
      if (parsed.type === "ASSESSMENT" && parsed.recommendation) {
        return { type: "ASSESSMENT", ...parsed };
      }
    } catch { /* fall through to safety net */ }
  }
  // No valid JSON — truncated response or unexpected format
  return {
    type: "ASSESSMENT",
    fraudScore: 50,
    reasoning: "AI response could not be parsed — please re-analyze.",
    recommendation: "FLAG",
  };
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

  // On first contact with no submitted evidence, pre-fill the assistant turn with
  // the opening of a QUESTION JSON. This makes it structurally impossible for the
  // model to output ASSESSMENT — it can only complete the question text.
  // The model's training strongly associates "no documents → reject", which overrides
  // prompt instructions. Pre-filling is the reliable fix.
  const noEvidence = additionalDocTexts.length === 0;
  const prefill = conversationTurn === 0 && noEvidence
    ? '{"type":"QUESTION","question":"'
    : null;

  const messages: MessageParam[] = [
    {
      role: "user",
      content: [
        policyContent,
        { type: "text", text: buildPolicyAssessmentPrompt(userDescription, conversationTurn, additionalContext) },
      ],
    },
  ];

  if (prefill) {
    messages.push({ role: "assistant", content: prefill });
  }

  const response = await client.messages.create({
    model: config.model,
    max_tokens: 2048,
    messages,
  });

  const responseText = response.content[0].type === "text" ? response.content[0].text : "";
  // When pre-filled, the SDK returns only the completion — prepend the prefix
  // so the parser sees the full valid JSON.
  const text = prefill ? prefill + responseText : responseText;
  return parsePolicyAssessmentJSON(text);
}
