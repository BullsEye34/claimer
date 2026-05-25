import { getLLMConfig } from "./config";
import { Provider } from "@prisma/client";
import {
  extractClaimDataAnthropic,
  scoreFraudAnthropic,
  estimatePayoutAnthropic,
  assessPolicyClaimAnthropic,
} from "./anthropic";
import {
  extractClaimDataOpenAICompat,
  scoreFraudOpenAICompat,
  estimatePayoutOpenAICompat,
  assessPolicyClaimOpenAICompat,
} from "./openai-compat";
import {
  extractClaimDataGemini,
  scoreFraudGemini,
  estimatePayoutGemini,
  assessPolicyClaimGemini,
} from "./gemini";
import { ClaimExtractionResult, FraudScoreResult, PayoutResult, PolicyAssessmentResult } from "./types";

export type { ClaimExtractionResult, FraudScoreResult, PayoutResult, PolicyAssessmentResult };
export { getLLMConfig } from "./config";
export { PROVIDER_DEFAULTS } from "./config";

export async function extractClaimData(
  imageBase64: string,
  mimeType: string
): Promise<ClaimExtractionResult> {
  const config = await getLLMConfig();
  if (config.provider === Provider.CLAUDE) return extractClaimDataAnthropic(config, imageBase64, mimeType);
  if (config.provider === Provider.GEMINI) return extractClaimDataGemini(config, imageBase64, mimeType);
  return extractClaimDataOpenAICompat(config, imageBase64, mimeType);
}

export async function scoreFraud(
  claimSummary: string,
  flags: string[]
): Promise<FraudScoreResult> {
  const config = await getLLMConfig();
  if (config.provider === Provider.CLAUDE) return scoreFraudAnthropic(config, claimSummary, flags);
  if (config.provider === Provider.GEMINI) return scoreFraudGemini(config, claimSummary, flags);
  return scoreFraudOpenAICompat(config, claimSummary, flags);
}

export async function assessPolicyClaim(
  policyBase64: string,
  policyMimeType: string,
  userDescription: string,
  conversationTurn: number,
  additionalDocTexts: string[]
): Promise<PolicyAssessmentResult> {
  const config = await getLLMConfig();
  if (config.provider === Provider.CLAUDE) return assessPolicyClaimAnthropic(config, policyBase64, policyMimeType, userDescription, conversationTurn, additionalDocTexts);
  if (config.provider === Provider.GEMINI) return assessPolicyClaimGemini(config, policyBase64, policyMimeType, userDescription, conversationTurn, additionalDocTexts);
  return assessPolicyClaimOpenAICompat(config, policyBase64, policyMimeType, userDescription, conversationTurn, additionalDocTexts);
}

export async function estimatePayout(claimSummary: string): Promise<PayoutResult> {
  const config = await getLLMConfig();
  if (config.provider === Provider.CLAUDE) return estimatePayoutAnthropic(config, claimSummary);
  if (config.provider === Provider.GEMINI) return estimatePayoutGemini(config, claimSummary);
  return estimatePayoutOpenAICompat(config, claimSummary);
}
