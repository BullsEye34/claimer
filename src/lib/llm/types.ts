export interface ClaimExtractionResult {
  claimType?: string;
  incidentDate?: string | null;
  description?: string;
  amountRequested?: number;
  location?: string | null;
  claimantName?: string | null;
  claimantEmail?: string | null;
  claimantPhone?: string | null;
  policyNumber?: string | null;
  confidence?: number;
}

export interface FraudScoreResult {
  score: number;
  reasoning: string;
  recommendation: "APPROVE" | "FLAG" | "REJECT";
}

export interface PayoutResult {
  estimate: number;
  reasoning: string;
  confidence: number;
}
