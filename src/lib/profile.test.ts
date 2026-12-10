import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockMaybeSingle, mockEq, mockSelect, mockFrom } = vi.hoisted(() => ({
  mockMaybeSingle: vi.fn(),
  mockEq: vi.fn(),
  mockSelect: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock('./supabase', () => ({
  supabase: {
    from: mockFrom,
  },
}));

import { fetchOwnProfile } from './profile';

describe('fetchOwnProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFrom.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ eq: mockEq });
    mockEq.mockReturnValue({ maybeSingle: mockMaybeSingle });
  });

  it('queries username and full_name for the authenticated user ID', async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: { username: 'Harsha', full_name: 'Harsha Reddy' },
      error: null,
    });

    const profile = await fetchOwnProfile('user-1');

    expect(mockFrom).toHaveBeenCalledWith('profiles');
    expect(mockSelect).toHaveBeenCalledWith('username, full_name');
    expect(mockEq).toHaveBeenCalledWith('id', 'user-1');
    expect(profile).toEqual({
      username: 'Harsha',
      full_name: 'Harsha Reddy',
    });
  });

  it('returns null gracefully when userId is blank, query errors, row is missing, or call throws', async () => {
    expect(await fetchOwnProfile('   ')).toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();

    mockMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: 'permission denied' },
    });
    expect(await fetchOwnProfile('user-1')).toBeNull();

    mockMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: null,
    });
    expect(await fetchOwnProfile('user-1')).toBeNull();

    mockMaybeSingle.mockRejectedValueOnce(new Error('Network error'));
    expect(await fetchOwnProfile('user-1')).toBeNull();
  });
});
