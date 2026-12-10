import { supabase } from './supabase';
import type { ClaimRecord, SubmitClaimInput } from '../types/claim';
import type { ItemRecord } from '../types/item';

function formatClaimError(message: string, code?: string): string {
  const normalized = message.toLowerCase();

  if (
    code === '23505' ||
    normalized.includes('claims_unique_item_claimant') ||
    normalized.includes('duplicate key')
  ) {
    return 'You have already submitted a claim for this item.';
  }

  if (
    normalized.includes('row-level security') ||
    normalized.includes('permission denied')
  ) {
    return 'This item cannot be claimed. It may belong to your own report or is no longer open.';
  }

  if (normalized.includes('claims_non_empty_verification_answers')) {
    return 'Please provide non-empty ownership verification answers.';
  }

  return message;
}

export async function submitClaim(
  input: SubmitClaimInput,
): Promise<{ data: ClaimRecord | null; error: string | null }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      data: null,
      error: 'Please sign in to submit an ownership claim.',
    };
  }

  const identifyingFeatures =
    input.verificationAnswers.identifying_features.trim();
  const contentsOrProof = input.verificationAnswers.contents_or_proof.trim();
  const additionalDetails =
    input.verificationAnswers.additional_details?.trim();

  if (!identifyingFeatures || !contentsOrProof) {
    return {
      data: null,
      error:
        'Please complete both required ownership verification questions before submitting.',
    };
  }

  const verificationAnswers = {
    identifying_features: identifyingFeatures,
    contents_or_proof: contentsOrProof,
    ...(additionalDetails ? { additional_details: additionalDetails } : {}),
  };

  // Omit id, status, and created_at so table defaults and RLS WITH CHECK apply cleanly
  const { data, error } = await supabase
    .from('claims')
    .insert({
      item_id: input.itemId,
      claimant_id: user.id,
      verification_answers: verificationAnswers,
    })
    .select()
    .single<ClaimRecord>();

  if (error) {
    return {
      data: null,
      error: formatClaimError(error.message, error.code),
    };
  }

  return { data, error: null };
}

export async function fetchVisibleClaims(): Promise<{
  data: ClaimRecord[];
  error: string | null;
}> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      data: [],
      error: 'Please sign in to view claims.',
    };
  }

  const { data, error } = await supabase
    .from('claims')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return {
      data: [],
      error: error.message,
    };
  }

  return {
    data: (data ?? []) as ClaimRecord[],
    error: null,
  };
}

export async function withdrawPendingClaim(
  claimId: string,
): Promise<{ error: string | null }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Please sign in to withdraw a claim.' };
  }

  const { data, error } = await supabase
    .from('claims')
    .delete()
    .eq('id', claimId)
    .eq('claimant_id', user.id)
    .eq('status', 'pending')
    .select('id');

  if (error) {
    return { error: error.message };
  }

  if (!data || data.length === 0) {
    return {
      error:
        'This claim can no longer be withdrawn because it is no longer pending.',
    };
  }

  return { error: null };
}

export async function reviewClaim(
  claimId: string,
  decision: 'approved' | 'rejected',
): Promise<{ data: ClaimRecord | null; error: string | null }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      data: null,
      error: 'Please sign in to review claims.',
    };
  }

  const { data, error } = await supabase.rpc('review_claim', {
    p_claim_id: claimId,
    p_decision: decision,
  });

  if (error) {
    return {
      data: null,
      error: error.message,
    };
  }

  return {
    data: data as ClaimRecord,
    error: null,
  };
}

export async function markItemRecovered(
  itemId: string,
): Promise<{ data: ItemRecord | null; error: string | null }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      data: null,
      error: 'Please sign in to update recovery status.',
    };
  }

  const { data, error } = await supabase.rpc('mark_item_recovered', {
    p_item_id: itemId,
  });

  if (error) {
    return {
      data: null,
      error: error.message,
    };
  }

  return {
    data: data as ItemRecord,
    error: null,
  };
}
