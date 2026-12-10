import { describe, expect, it } from 'vitest';
import { getNonEmptyString, resolveUserDisplayName } from './userDisplayName';

describe('getNonEmptyString', () => {
  it('trims non-empty strings and returns null for blank or non-string inputs', () => {
    expect(getNonEmptyString('  Harsha  ')).toBe('Harsha');
    expect(getNonEmptyString('   ')).toBeNull();
    expect(getNonEmptyString('')).toBeNull();
    expect(getNonEmptyString(null)).toBeNull();
    expect(getNonEmptyString(undefined)).toBeNull();
    expect(getNonEmptyString(123)).toBeNull();
  });
});

describe('resolveUserDisplayName', () => {
  it('prioritizes trimmed user_metadata.username over profile, full_name, and email', () => {
    expect(
      resolveUserDisplayName(
        {
          email: 'harsha@campus.edu',
          user_metadata: { username: '  Harsha  ', full_name: 'Harsha Reddy' },
        },
        { username: 'profile_name', full_name: 'Profile Full' },
      ),
    ).toBe('Harsha');
  });

  it('falls back to public.profiles.username when user_metadata.username is unavailable', () => {
    expect(
      resolveUserDisplayName(
        {
          email: 'harsha@campus.edu',
          user_metadata: { username: '   ', full_name: 'Harsha Reddy' },
        },
        { username: '  Harsha  ', full_name: 'Harsha Reddy' },
      ),
    ).toBe('Harsha');
  });

  it('falls back to full_name for legacy accounts without a username', () => {
    expect(
      resolveUserDisplayName(
        {
          email: 'harsha@campus.edu',
          user_metadata: { full_name: 'Metadata Full' },
        },
        { username: null, full_name: '  Harsha Reddy  ' },
      ),
    ).toBe('Harsha Reddy');

    expect(
      resolveUserDisplayName(
        {
          email: 'harsha@campus.edu',
          user_metadata: { full_name: '  Harsha Reddy  ' },
        },
        null,
      ),
    ).toBe('Harsha Reddy');
  });

  it('falls back to email only as a last resort, then Campus Member', () => {
    expect(
      resolveUserDisplayName(
        {
          email: 'harsha@campus.edu',
          user_metadata: {},
        },
        { username: null, full_name: null },
      ),
    ).toBe('harsha@campus.edu');

    expect(
      resolveUserDisplayName(
        {
          email: '',
          user_metadata: {},
        },
        null,
      ),
    ).toBe('Campus Member');
  });
});
