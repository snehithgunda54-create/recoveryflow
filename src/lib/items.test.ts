import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AvailableItem, ItemRecord } from '../types/item';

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
  createItemReport,
  fetchAvailableItems,
  fetchMyItems,
} from './items';

const AUTH_USER = {
  id: 'user-123',
  email: 'student@campus.edu',
};

function makeItemRecord(overrides: Partial<ItemRecord> = {}): ItemRecord {
  return {
    id: 'item-uuid-1',
    user_id: AUTH_USER.id,
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Navy backpack with water bottle pocket',
    image_url: null,
    location: 'Main Library 2F',
    report_date: '2026-12-10',
    item_type: 'lost',
    status: 'open',
    created_at: '2026-12-10T10:00:00Z',
    ...overrides,
  };
}

function makeAvailableItem(
  overrides: Partial<AvailableItem> = {},
): AvailableItem {
  return {
    id: 'item-uuid-1',
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Navy backpack with water bottle pocket',
    image_url: null,
    location: 'Main Library 2F',
    report_date: '2026-12-10',
    item_type: 'found',
    status: 'open',
    created_at: '2026-12-10T10:00:00Z',
    is_owner: false,
    ...overrides,
  };
}

describe('items service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createItemReport', () => {
    it('creates a lost item report for an authenticated user and omits id, status, and created_at', async () => {
      const savedItem = makeItemRecord({ item_type: 'lost', status: 'open' });
      const singleMock = vi
        .fn()
        .mockResolvedValue({ data: savedItem, error: null });
      const selectMock = vi.fn().mockReturnValue({ single: singleMock });
      const insertMock = vi.fn().mockReturnValue({ select: selectMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ insert: insertMock });

      const result = await createItemReport({
        itemName: '  Blue Backpack  ',
        category: '  Bags & Backpacks ',
        description: '  Navy backpack with water bottle pocket  ',
        location: '  Main Library 2F  ',
        reportDate: ' 2026-12-10 ',
        itemType: 'lost',
      });

      expect(mockFrom).toHaveBeenCalledWith('items');
      expect(insertMock).toHaveBeenCalledTimes(1);

      const insertedPayload = insertMock.mock.calls[0][0];
      expect(insertedPayload).toEqual({
        user_id: AUTH_USER.id,
        item_name: 'Blue Backpack',
        category: 'Bags & Backpacks',
        description: 'Navy backpack with water bottle pocket',
        image_url: null,
        location: 'Main Library 2F',
        report_date: '2026-12-10',
        item_type: 'lost',
      });
      expect(insertedPayload).not.toHaveProperty('status');
      expect(insertedPayload).not.toHaveProperty('id');
      expect(insertedPayload).not.toHaveProperty('created_at');

      expect(selectMock).toHaveBeenCalledWith();
      expect(singleMock).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ data: savedItem, error: null });
    });

    it('creates a found item report with item_type set to found', async () => {
      const savedItem = makeItemRecord({ item_type: 'found', status: 'open' });
      const singleMock = vi
        .fn()
        .mockResolvedValue({ data: savedItem, error: null });
      const selectMock = vi.fn().mockReturnValue({ single: singleMock });
      const insertMock = vi.fn().mockReturnValue({ select: selectMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ insert: insertMock });

      const result = await createItemReport({
        itemName: 'Blue Backpack',
        category: 'Bags & Backpacks',
        description: 'Found near study tables on 2nd floor',
        location: 'Main Library',
        reportDate: '2026-12-10',
        itemType: 'found',
      });

      expect(insertMock.mock.calls[0][0].item_type).toBe('found');
      expect(result).toEqual({ data: savedItem, error: null });
    });

    it('rejects submission when user is not authenticated or auth check errors', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const noUserResult = await createItemReport({
        itemName: 'Blue Backpack',
        category: 'Bags & Backpacks',
        description: 'Lost in library',
        location: 'Main Library',
        reportDate: '2026-12-10',
        itemType: 'lost',
      });

      expect(noUserResult).toEqual({
        data: null,
        error: 'Your session has expired. Please sign in again to submit a report.',
      });
      expect(mockFrom).not.toHaveBeenCalled();

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: { message: 'JWT expired' },
      });

      const authErrorResult = await createItemReport({
        itemName: 'Blue Backpack',
        category: 'Bags & Backpacks',
        description: 'Lost in library',
        location: 'Main Library',
        reportDate: '2026-12-10',
        itemType: 'lost',
      });

      expect(authErrorResult).toEqual({
        data: null,
        error: 'Your session has expired. Please sign in again to submit a report.',
      });
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('validates that all required fields are non-empty after trimming', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });

      const invalidInputs = [
        {
          itemName: '   ',
          category: 'Electronics',
          description: 'Black laptop charger',
          location: 'Hall 1',
          reportDate: '2026-12-10',
          itemType: 'lost' as const,
        },
        {
          itemName: 'Charger',
          category: '',
          description: 'Black laptop charger',
          location: 'Hall 1',
          reportDate: '2026-12-10',
          itemType: 'lost' as const,
        },
        {
          itemName: 'Charger',
          category: 'Electronics',
          description: '   ',
          location: 'Hall 1',
          reportDate: '2026-12-10',
          itemType: 'lost' as const,
        },
        {
          itemName: 'Charger',
          category: 'Electronics',
          description: 'Black laptop charger',
          location: '  ',
          reportDate: '2026-12-10',
          itemType: 'lost' as const,
        },
        {
          itemName: 'Charger',
          category: 'Electronics',
          description: 'Black laptop charger',
          location: 'Hall 1',
          reportDate: '',
          itemType: 'lost' as const,
        },
      ];

      for (const input of invalidInputs) {
        const result = await createItemReport(input);
        expect(result).toEqual({
          data: null,
          error: 'Please fill in all required fields before submitting.',
        });
      }

      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('maps RLS, permission, check-constraint, and generic database insert errors', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });

      const setupInsertError = (message: string) => {
        const singleMock = vi
          .fn()
          .mockResolvedValue({ data: null, error: { message } });
        const selectMock = vi.fn().mockReturnValue({ single: singleMock });
        const insertMock = vi.fn().mockReturnValue({ select: selectMock });
        mockFrom.mockReturnValue({ insert: insertMock });
      };

      const validInput = {
        itemName: 'Blue Backpack',
        category: 'Bags & Backpacks',
        description: 'Lost near library entrance',
        location: 'Main Library',
        reportDate: '2026-12-10',
        itemType: 'lost' as const,
      };

      setupInsertError('new row violates row-level security policy for table "items"');
      expect(await createItemReport(validInput)).toEqual({
        data: null,
        error: 'You must be signed in with a valid campus session to submit a report.',
      });

      setupInsertError('permission denied for table items');
      expect(await createItemReport(validInput)).toEqual({
        data: null,
        error: 'You must be signed in with a valid campus session to submit a report.',
      });

      setupInsertError('new row violates check constraint "items_item_name_check"');
      expect(await createItemReport(validInput)).toEqual({
        data: null,
        error: 'Please verify all required fields are filled out with valid values.',
      });

      setupInsertError('connection timeout');
      expect(await createItemReport(validInput)).toEqual({
        data: null,
        error: 'connection timeout',
      });
    });
  });

  describe('fetchAvailableItems', () => {
    it('calls get_available_items RPC and returns items on success', async () => {
      const items = [
        makeAvailableItem({ id: 'lost-1', item_type: 'lost' }),
        makeAvailableItem({ id: 'found-1', item_type: 'found' }),
      ];
      mockRpc.mockResolvedValue({ data: items, error: null });

      const result = await fetchAvailableItems();

      expect(mockRpc).toHaveBeenCalledWith('get_available_items');
      expect(result).toEqual({ data: items, error: null });
    });

    it('returns an empty array when RPC returns an empty array or null data', async () => {
      mockRpc.mockResolvedValue({ data: [], error: null });
      expect(await fetchAvailableItems()).toEqual({ data: [], error: null });

      mockRpc.mockResolvedValue({ data: null, error: null });
      expect(await fetchAvailableItems()).toEqual({ data: [], error: null });
    });

    it('maps Authentication required and generic RPC errors clearly', async () => {
      mockRpc.mockResolvedValue({
        data: null,
        error: { message: 'Authentication required' },
      });
      expect(await fetchAvailableItems()).toEqual({
        data: [],
        error: 'Please sign in to view available campus reports.',
      });

      mockRpc.mockResolvedValue({
        data: null,
        error: { message: 'RPC execution failed' },
      });
      expect(await fetchAvailableItems()).toEqual({
        data: [],
        error: 'RPC execution failed',
      });
    });
  });

  describe('fetchMyItems', () => {
    it('queries items ordered by created_at descending for an authenticated user', async () => {
      const myItems = [
        makeItemRecord({ id: 'item-2', status: 'claimed' }),
        makeItemRecord({ id: 'item-1', status: 'open' }),
      ];
      const orderMock = vi
        .fn()
        .mockResolvedValue({ data: myItems, error: null });
      const selectMock = vi.fn().mockReturnValue({ order: orderMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ select: selectMock });

      const result = await fetchMyItems();

      expect(mockFrom).toHaveBeenCalledWith('items');
      expect(selectMock).toHaveBeenCalledWith('*');
      expect(orderMock).toHaveBeenCalledWith('created_at', {
        ascending: false,
      });
      expect(result).toEqual({ data: myItems, error: null });
    });

    it('returns an empty array when the user has no items or data is null', async () => {
      const orderMock = vi.fn().mockResolvedValue({ data: null, error: null });
      const selectMock = vi.fn().mockReturnValue({ order: orderMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ select: selectMock });

      expect(await fetchMyItems()).toEqual({ data: [], error: null });
    });

    it('rejects unauthenticated callers without querying items', async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const result = await fetchMyItems();

      expect(result).toEqual({
        data: [],
        error: 'Please sign in to view your reported items.',
      });
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('returns database error messages when querying items fails', async () => {
      const orderMock = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Database unavailable' },
      });
      const selectMock = vi.fn().mockReturnValue({ order: orderMock });

      mockGetUser.mockResolvedValue({
        data: { user: AUTH_USER },
        error: null,
      });
      mockFrom.mockReturnValue({ select: selectMock });

      expect(await fetchMyItems()).toEqual({
        data: [],
        error: 'Database unavailable',
      });
    });
  });
});
