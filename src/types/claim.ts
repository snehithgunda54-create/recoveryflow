export type ClaimStatus = 'pending' | 'approved' | 'rejected';

export interface VerificationAnswers {
  identifying_features: string;
  contents_or_proof: string;
  additional_details?: string;
}

export interface ClaimRecord {
  id: string;
  item_id: string;
  claimant_id: string;
  verification_answers: VerificationAnswers | Record<string, unknown> | string;
  status: ClaimStatus;
  created_at: string;
}

export interface SubmitClaimInput {
  itemId: string;
  verificationAnswers: VerificationAnswers;
}
