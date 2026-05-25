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
  recommendation: "APPROVE" | "REVIEW" | "FLAG" | "REJECT";
}

export interface PayoutResult {
  estimate: number;
  reasoning: string;
  confidence: number;
}

export type PolicyAssessmentResult =
  | { type: "QUESTION"; question: string }
  | {
      type: "ASSESSMENT";
      claimType?: string;
      incidentDate?: string | null;
      amountRequested?: number | null;
      claimantName?: string | null;
      claimantEmail?: string | null;
      claimantPhone?: string | null;
      fraudScore: number;
      reasoning: string;
      recommendation: "APPROVE" | "REVIEW" | "FLAG" | "REJECT";
      payoutEstimate?: number | null;
    };
