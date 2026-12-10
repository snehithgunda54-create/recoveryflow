import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClaimRecord } from '../types/claim';
import type { ItemRecord } from '../types/item';

const { mockGetUser, mockFrom, mockRpc } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
}));

vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      getUser: mockGetUser,
    },
    from: mockFrom,
    rpc: mockRpc,
  },
}));

import {
  fetchVisibleClaims,
  markItemRecovered,
  reviewClaim,
  submitClaim,
  withdrawPendingClaim,
} from './claims';

const AUTH_USER = {
  id: 'claimant-123',
  email: 'claimant@campus.edu',
};

function makeClaimRecord(overrides: Partial<ClaimRecord> = {}): ClaimRecord {
  return {
    id: 'claim-uuid-1',
    item_id: 'item-uuid-1',
    claimant_id: AUTH_USER.id,
    verification_answers: {
      identifying_features: 'Small tear on front pocket',
      contents_or_proof: 'Blue notebook inside',
    },
    status: 'pending',
    created_at: '2026-12-10T11:00:00Z',
    ...overrides,
  };
}

describe('claims service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('submitClaim', () => {
    it('submits permitted claim fields only and omits id, status, and created_at', async () => {
      const savedClaim = makeClaimRecord({
        verification_answers: {
          identifying_features: 'Small tear on front pocket',
          contents_or_proof: 'Blue notebook inside',
          additional_details: 'Lost at 2 PM',
        },
      });
      const singleMock = vi
        .fn()
        .mockResolvedValue({ data: savedClaim, error: null });
      const selectMock = vi.fn().mockReturnValue({ single: singleMock });
      const insertMock = vi.fn().mockReturnValue({ select: selectMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ insert: insertMock });

      const result = await submitClaim({
        itemId: 'item-uuid-1',
        verificationAnswers: {
          identifying_features: '  Small tear on front pocket  ',
          contents_or_proof: '  Blue notebook inside  ',
          additional_details: '  Lost at 2 PM  ',
        },
      });

      expect(mockFrom).toHaveBeenCalledWith('claims');
      expect(insertMock).toHaveBeenCalledTimes(1);

      const insertedPayload = insertMock.mock.calls[0][0];
      expect(insertedPayload).toEqual({
        item_id: 'item-uuid-1',
        claimant_id: AUTH_USER.id,
        verification_answers: {
          identifying_features: 'Small tear on front pocket',
          contents_or_proof: 'Blue notebook inside',
          additional_details: 'Lost at 2 PM',
        },
      });
      expect(insertedPayload).not.toHaveProperty('id');
      expect(insertedPayload).not.toHaveProperty('status');
      expect(insertedPayload).not.toHaveProperty('created_at');

      expect(selectMock).toHaveBeenCalledWith();
      expect(singleMock).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ data: savedClaim, error: null });
    });

    it('omits additional_details when blank or undefined', async () => {
      const savedClaim = makeClaimRecord();
      const singleMock = vi
        .fn()
        .mockResolvedValue({ data: savedClaim, error: null });
      const selectMock = vi.fn().mockReturnValue({ single: singleMock });
      const insertMock = vi.fn().mockReturnValue({ select: selectMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ insert: insertMock });

      await submitClaim({
        itemId: 'item-uuid-1',
        verificationAnswers: {
          identifying_features: 'Initials SG inside',
          contents_or_proof: 'Silver keychain',
          additional_details: '   ',
        },
      });

      expect(insertMock.mock.calls[0][0].verification_answers).toEqual({
        identifying_features: 'Initials SG inside',
        contents_or_proof: 'Silver keychain',
      });
    });

    it('rejects unauthenticated users without querying claims', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const result = await submitClaim({
        itemId: 'item-uuid-1',
        verificationAnswers: {
          identifying_features: 'Sticker on laptop',
          contents_or_proof: 'Serial ending 4412',
        },
      });

      expect(result).toEqual({
        data: null,
        error: 'Please sign in to submit an ownership claim.',
      });
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('validates that both required verification answers are non-empty', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });

      expect(
        await submitClaim({
          itemId: 'item-uuid-1',
          verificationAnswers: {
            identifying_features: '   ',
            contents_or_proof: 'Notebook',
          },
        }),
      ).toEqual({
        data: null,
        error:
          'Please complete both required ownership verification questions before submitting.',
      });

      expect(
        await submitClaim({
          itemId: 'item-uuid-1',
          verificationAnswers: {
            identifying_features: 'Red zipper',
            contents_or_proof: '',
          },
        }),
      ).toEqual({
        data: null,
        error:
          'Please complete both required ownership verification questions before submitting.',
      });

      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('maps duplicate claim, RLS rejection, check-constraint, and generic DB errors', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });

      const setupInsertError = (message: string, code?: string) => {
        const singleMock = vi
          .fn()
          .mockResolvedValue({ data: null, error: { message, code } });
        const selectMock = vi.fn().mockReturnValue({ single: singleMock });
        const insertMock = vi.fn().mockReturnValue({ select: selectMock });
        mockFrom.mockReturnValue({ insert: insertMock });
      };

      const validInput = {
        itemId: 'item-uuid-1',
        verificationAnswers: {
          identifying_features: 'Tear on strap',
          contents_or_proof: 'Calculator inside',
        },
      };

      setupInsertError(
        'duplicate key value violates unique constraint "claims_unique_item_claimant"',
        '23505',
      );
      expect(await submitClaim(validInput)).toEqual({
        data: null,
        error: 'You have already submitted a claim for this item.',
      });

      setupInsertError('new row violates row-level security policy for table "claims"');
      expect(await submitClaim(validInput)).toEqual({
        data: null,
        error:
          'This item cannot be claimed. It may belong to your own report or is no longer open.',
      });

      setupInsertError('new row violates check constraint "claims_non_empty_verification_answers"');
      expect(await submitClaim(validInput)).toEqual({
        data: null,
        error: 'Please provide non-empty ownership verification answers.',
      });

      setupInsertError('network error');
      expect(await submitClaim(validInput)).toEqual({
        data: null,
        error: 'network error',
      });
    });
  });

  describe('fetchVisibleClaims', () => {
    it('fetches visible claims ordered newest-first for authenticated users', async () => {
      const claims = [
        makeClaimRecord({ id: 'claim-2' }),
        makeClaimRecord({ id: 'claim-1', status: 'approved' }),
      ];
      const orderMock = vi.fn().mockResolvedValue({ data: claims, error: null });
      const selectMock = vi.fn().mockReturnValue({ order: orderMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ select: selectMock });

      const result = await fetchVisibleClaims();

      expect(mockFrom).toHaveBeenCalledWith('claims');
      expect(selectMock).toHaveBeenCalledWith('*');
      expect(orderMock).toHaveBeenCalledWith('created_at', {
        ascending: false,
      });
      expect(result).toEqual({ data: claims, error: null });
    });

    it('returns an empty array when no claims exist or data is null', async () => {
      const orderMock = vi.fn().mockResolvedValue({ data: null, error: null });
      const selectMock = vi.fn().mockReturnValue({ order: orderMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ select: selectMock });

      expect(await fetchVisibleClaims()).toEqual({ data: [], error: null });
    });

    it('rejects unauthenticated users and surfaces database errors', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      expect(await fetchVisibleClaims()).toEqual({
        data: [],
        error: 'Please sign in to view claims.',
      });
      expect(mockFrom).not.toHaveBeenCalled();

      const orderMock = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Failed to query claims' },
      });
      const selectMock = vi.fn().mockReturnValue({ order: orderMock });
      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ select: selectMock });

      expect(await fetchVisibleClaims()).toEqual({
        data: [],
        error: 'Failed to query claims',
      });
    });
  });

  describe('withdrawPendingClaim', () => {
    it('filters deletion by id, claimant_id, and pending status on success', async () => {
      const selectMock = vi.fn().mockResolvedValue({
        data: [{ id: 'claim-uuid-1' }],
        error: null,
      });
      const eqStatusMock = vi.fn().mockReturnValue({ select: selectMock });
      const eqClaimantMock = vi.fn().mockReturnValue({ eq: eqStatusMock });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqClaimantMock });
      const deleteMock = vi.fn().mockReturnValue({ eq: eqIdMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ delete: deleteMock });

      const result = await withdrawPendingClaim('claim-uuid-1');

      expect(mockFrom).toHaveBeenCalledWith('claims');
      expect(deleteMock).toHaveBeenCalledTimes(1);
      expect(eqIdMock).toHaveBeenCalledWith('id', 'claim-uuid-1');
      expect(eqClaimantMock).toHaveBeenCalledWith('claimant_id', AUTH_USER.id);
      expect(eqStatusMock).toHaveBeenCalledWith('status', 'pending');
      expect(selectMock).toHaveBeenCalledWith('id');
      expect(result).toEqual({ error: null });
    });

    it('returns an error when 0 rows were deleted because the claim is not withdrawable', async () => {
      // Simulate PostgREST returning 0 matching rows when claim is already approved/rejected
      const selectMock = vi.fn().mockResolvedValue({ data: [], error: null });
      const eqStatusMock = vi.fn().mockReturnValue({ select: selectMock });
      const eqClaimantMock = vi.fn().mockReturnValue({ eq: eqStatusMock });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqClaimantMock });
      const deleteMock = vi.fn().mockReturnValue({ eq: eqIdMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ delete: deleteMock });

      const emptyResult = await withdrawPendingClaim('approved-claim-id');

      expect(selectMock).toHaveBeenCalledWith('id');
      expect(emptyResult).toEqual({
        error:
          'This claim can no longer be withdrawn because it is no longer pending.',
      });

      selectMock.mockResolvedValueOnce({ data: null, error: null });
      expect(await withdrawPendingClaim('missing-claim-id')).toEqual({
        error:
          'This claim can no longer be withdrawn because it is no longer pending.',
      });
    });

    it('rejects unauthenticated users and surfaces database delete errors', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      expect(await withdrawPendingClaim('claim-uuid-1')).toEqual({
        error: 'Please sign in to withdraw a claim.',
      });
      expect(mockFrom).not.toHaveBeenCalled();

      const selectMock = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Delete failed due to RLS' },
      });
      const eqStatusMock = vi.fn().mockReturnValue({ select: selectMock });
      const eqClaimantMock = vi.fn().mockReturnValue({ eq: eqStatusMock });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqClaimantMock });
      const deleteMock = vi.fn().mockReturnValue({ eq: eqIdMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ delete: deleteMock });

      expect(await withdrawPendingClaim('claim-uuid-1')).toEqual({
        error: 'Delete failed due to RLS',
      });
    });
  });

  describe('reviewClaim', () => {
    it('calls review_claim RPC with exact arguments for approval and rejection', async () => {
      const approvedClaim = makeClaimRecord({ status: 'approved' });
      const rejectedClaim = makeClaimRecord({ status: 'rejected' });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockRpc.mockResolvedValueOnce({ data: approvedClaim, error: null });

      const approveResult = await reviewClaim('claim-uuid-1', 'approved');
      expect(mockRpc).toHaveBeenCalledWith('review_claim', {
        p_claim_id: 'claim-uuid-1',
        p_decision: 'approved',
      });
      expect(approveResult).toEqual({ data: approvedClaim, error: null });

      mockRpc.mockResolvedValueOnce({ data: rejectedClaim, error: null });

      const rejectResult = await reviewClaim('claim-uuid-1', 'rejected');
      expect(mockRpc).toHaveBeenCalledWith('review_claim', {
        p_claim_id: 'claim-uuid-1',
        p_decision: 'rejected',
      });
      expect(rejectResult).toEqual({ data: rejectedClaim, error: null });
    });

    it('rejects unauthenticated callers and surfaces RPC errors', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      expect(await reviewClaim('claim-uuid-1', 'approved')).toEqual({
        data: null,
        error: 'Please sign in to review claims.',
      });
      expect(mockRpc).not.toHaveBeenCalled();

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockRpc.mockResolvedValue({
        data: null,
        error: { message: 'Only the item owner can review claims' },
      });

      expect(await reviewClaim('claim-uuid-1', 'approved')).toEqual({
        data: null,
        error: 'Only the item owner can review claims',
      });
    });
  });

  describe('markItemRecovered', () => {
    it('calls mark_item_recovered RPC with p_item_id and returns updated item', async () => {
      const recoveredItem: ItemRecord = {
        id: 'item-uuid-1',
        user_id: AUTH_USER.id,
        item_name: 'Blue Backpack',
        category: 'Bags & Backpacks',
        description: 'Recovered backpack',
        image_url: null,
        location: 'Main Library',
        report_date: '2026-12-10',
        item_type: 'found',
        status: 'recovered',
        created_at: '2026-12-10T10:00:00Z',
      };

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockRpc.mockResolvedValue({ data: recoveredItem, error: null });

      const result = await markItemRecovered('item-uuid-1');

      expect(mockRpc).toHaveBeenCalledWith('mark_item_recovered', {
        p_item_id: 'item-uuid-1',
      });
      expect(result).toEqual({ data: recoveredItem, error: null });
    });

    it('rejects unauthenticated callers and surfaces unauthorized or invalid state RPC errors', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      expect(await markItemRecovered('item-uuid-1')).toEqual({
        data: null,
        error: 'Please sign in to update recovery status.',
      });
      expect(mockRpc).not.toHaveBeenCalled();

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockRpc.mockResolvedValue({
        data: null,
        error: { message: 'Only claimed items can be marked as recovered' },
      });

      expect(await markItemRecovered('item-uuid-1')).toEqual({
        data: null,
        error: 'Only claimed items can be marked as recovered',
      });
    });
  });
});
