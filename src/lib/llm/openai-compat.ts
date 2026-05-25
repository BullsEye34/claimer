import OpenAI from "openai";
import { PDFParse } from "pdf-parse";
import { LLMConfig } from "./config";
import {
  ClaimExtractionResult,
  FraudScoreResult,
  PayoutResult,
  PolicyAssessmentResult,
} from "./types";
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
  return new OpenAI({
    baseURL: config.baseUrl ?? "http://localhost:11434/v1",
    // Local servers don't validate keys, but the SDK requires a non-empty string.
    apiKey: config.apiKey || "no-key-required",
  });
}

/**
 * Extract plain text from a PDF buffer using pdf-parse v2.
 * Falls back to an empty string if parsing fails.
 */
async function extractPdfText(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  return result.text.trim();
}

export async function extractClaimDataOpenAICompat(
  config: LLMConfig,
  imageBase64: string,
  mimeType: string
): Promise<ClaimExtractionResult> {
  const client = getClient(config);

  // Text-only models (most local LLMs) cannot accept image_url content.
  // For PDFs we extract the text and send it as a plain text prompt.
  // For images we try the vision path (model must support it).
  let messageContent: OpenAI.ChatCompletionContentPart[];

  if (mimeType === "application/pdf") {
    const buffer = Buffer.from(imageBase64, "base64");
    const pdfText = await extractPdfText(buffer);

    const textBody = pdfText
      ? `The following text was extracted from an insurance claim PDF document:\n\n<document>\n${pdfText}\n</document>\n\n${EXTRACTION_PROMPT}`
      : `No text could be extracted from the document. Please return a best-guess JSON with null values.\n\n${EXTRACTION_PROMPT}`;

    messageContent = [{ type: "text", text: textBody }];
  } else {
    messageContent = [
      {
        type: "image_url",
        image_url: { url: `data:${mimeType};base64,${imageBase64}` },
      },
      { type: "text", text: EXTRACTION_PROMPT },
    ];
  }

  const response = await client.chat.completions.create({
    model: config.model,
    max_tokens: 1024,
    messages: [{ role: "user", content: messageContent }],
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

export async function assessPolicyClaimOpenAICompat(
  config: LLMConfig,
  policyBase64: string,
  _policyMimeType: string,
  userDescription: string,
  conversationTurn: number,
  additionalDocTexts: string[]
): Promise<PolicyAssessmentResult> {
  const client = getClient(config);

  // Extract text from the policy PDF for text-only models.
  const policyBuffer = Buffer.from(policyBase64, "base64");
  const policyText = await extractPdfText(policyBuffer);

  const additionalContext = additionalDocTexts.length > 0 ? additionalDocTexts.join("\n\n---\n\n") : undefined;

  const prompt = `The following text was extracted from the claimant's insurance policy document:\n\n<policy>\n${policyText}\n</policy>\n\n${buildPolicyAssessmentPrompt(userDescription, conversationTurn, additionalContext)}`;

  // On first contact with no evidence, inject a partial assistant message to force
  // QUESTION output. OpenAI-compat servers (MLX, Ollama, LM Studio) support this
  // the same way Anthropic does — the model continues from the injected prefix.
  const noEvidence = additionalDocTexts.length === 0;
  const prefill = conversationTurn === 0 && noEvidence
    ? '{"type":"QUESTION","question":"'
    : null;

  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: "user", content: prompt },
  ];
  if (prefill) {
    messages.push({ role: "assistant", content: prefill });
  }

  const response = await client.chat.completions.create({
    model: config.model,
    max_tokens: 2048,
    messages,
  });

  const responseText = response.choices[0]?.message?.content ?? "";
  const text = prefill ? prefill + responseText : responseText;
  return parsePolicyAssessmentJSON(text);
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
