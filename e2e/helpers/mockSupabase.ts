import type { Request, Route } from '@playwright/test';
import type { ClaimRecord, ClaimStatus } from '../../src/types/claim';
import type { AvailableItem, ItemRecord } from '../../src/types/item';

export interface MockUser {
  id: string;
  email: string;
  password: string;
  confirmed: boolean;
  username?: string | null;
}

export interface MockProfile {
  id: string;
  full_name: string | null;
  username: string | null;
  created_at: string;
}

export interface MockSessionEntry {
  accessToken: string;
  refreshToken: string;
  userId: string;
  expiresAt: number;
}

export interface CreateMockSupabaseOptions {
  emailConfirmationRequired?: boolean;
  users?: MockUser[];
  profiles?: MockProfile[];
  items?: ItemRecord[];
  claims?: ClaimRecord[];
}

export const DEFAULT_MOCK_USERS: MockUser[] = [
  {
    id: 'user-a',
    email: 'alice@campus.edu',
    password: 'Password123!',
    confirmed: true,
  },
  {
    id: 'user-b',
    email: 'bob@campus.edu',
    password: 'Password123!',
    confirmed: true,
  },
  {
    id: 'user-c',
    email: 'carol@campus.edu',
    password: 'Password123!',
    confirmed: true,
  },
];

const BASE_CREATED_AT_MS = Date.UTC(2026, 11, 10, 12, 0, 0);

function jsonResponse(
  route: Route,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers,
    body: JSON.stringify(body),
  });
}

function toGoTrueUser(user: MockUser, hasIdentity = true) {
  return {
    id: user.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: user.email,
    email_confirmed_at: user.confirmed ? '2026-12-10T10:00:00Z' : null,
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: user.username ? { username: user.username } : {},
    identities: hasIdentity
      ? [
          {
            id: `identity-${user.id}`,
            user_id: user.id,
            provider: 'email',
            identity_data: { email: user.email, sub: user.id },
          },
        ]
      : [],
    created_at: '2026-12-10T10:00:00Z',
    updated_at: '2026-12-10T10:00:00Z',
  };
}

function isNonEmptyVerificationAnswers(value: unknown): boolean {
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (value && typeof value === 'object') {
    return Object.keys(value).length > 0;
  }
  return false;
}

function parseEqFilter(
  searchParams: URLSearchParams,
  key: string,
): string | null {
  const raw = searchParams.get(key);
  if (!raw || !raw.startsWith('eq.')) return null;
  return raw.slice(3);
}

export function createMockSupabaseBackend(
  options: CreateMockSupabaseOptions = {},
) {
  const users = new Map<string, MockUser>();
  for (const user of options.users ?? DEFAULT_MOCK_USERS) {
    users.set(user.id, { ...user });
  }

  const sessions = new Map<string, MockSessionEntry>();
  const profiles: MockProfile[] = options.profiles
    ? [...options.profiles]
    : Array.from(users.values()).map((user) => ({
        id: user.id,
        full_name: null,
        username: user.username ?? null,
        created_at: '2026-12-10T10:00:00Z',
      }));
  const items: ItemRecord[] = [...(options.items ?? [])];
  const claims: ClaimRecord[] = [...(options.claims ?? [])];

  let emailConfirmationRequired = options.emailConfirmationRequired ?? false;
  let seqCounter = 0;

  function nextId(prefix: string): string {
    seqCounter += 1;
    return `${prefix}-${seqCounter}`;
  }

  function nextTimestamp(): string {
    seqCounter += 1;
    return new Date(BASE_CREATED_AT_MS + seqCounter * 1000).toISOString();
  }

  function findUserByEmail(email: string): MockUser | undefined {
    const normalized = email.trim().toLowerCase();
    for (const user of users.values()) {
      if (user.email.toLowerCase() === normalized) {
        return user;
      }
    }
    return undefined;
  }

  function issueSession(user: MockUser) {
    seqCounter += 1;
    const accessToken = `mock-access-${user.id}-${seqCounter}`;
    const refreshToken = `mock-refresh-${user.id}-${seqCounter}`;
    const expiresIn = 3600;
    const expiresAt = Math.floor(Date.now() / 1000) + expiresIn;

    sessions.set(accessToken, {
      accessToken,
      refreshToken,
      userId: user.id,
      expiresAt,
    });

    return {
      access_token: accessToken,
      token_type: 'bearer',
      expires_in: expiresIn,
      expires_at: expiresAt,
      refresh_token: refreshToken,
      user: toGoTrueUser(user),
    };
  }

  function resolveCallerUser(request: Request): MockUser | null {
    const headers = request.headers();
    const authHeader = headers['authorization'] ?? headers['Authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const session = sessions.get(token);
    if (!session) {
      return null;
    }

    return users.get(session.userId) ?? null;
  }

  function parseJsonBody(request: Request): Record<string, unknown> {
    const raw = request.postData();
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  function getBearerToken(request: Request): string | null {
    const headers = request.headers();
    const authHeader = headers['authorization'] ?? headers['Authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    return authHeader.slice('Bearer '.length).trim();
  }

  async function handleAuth(
    route: Route,
    request: Request,
    url: URL,
  ): Promise<boolean> {
    const method = request.method();
    const path = url.pathname;

    if (method === 'POST' && path === '/auth/v1/signup') {
      const body = parseJsonBody(request);
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const metadata =
        body.data && typeof body.data === 'object'
          ? (body.data as Record<string, unknown>)
          : undefined;
      const rawUsername =
        typeof metadata?.username === 'string' ? metadata.username.trim() : '';
      const username = rawUsername.length > 0 ? rawUsername : null;

      if (!email || password.length < 6) {
        await jsonResponse(route, 422, {
          code: 'weak_password',
          message: 'Password should be at least 6 characters.',
        });
        return true;
      }

      if (username !== null && !/^[A-Za-z0-9_.-]{3,30}$/.test(username)) {
        await jsonResponse(route, 422, {
          code: 'unexpected_failure',
          message:
            'new row for relation "profiles" violates check constraint "profiles_username_format"',
        });
        return true;
      }

      if (
        username !== null &&
        profiles.some(
          (p) =>
            p.username !== null &&
            p.username.toLowerCase() === username.toLowerCase(),
        )
      ) {
        await jsonResponse(route, 422, {
          code: 'unexpected_failure',
          message:
            'duplicate key value violates unique constraint "idx_profiles_username_unique"',
        });
        return true;
      }

      const existing = findUserByEmail(email);
      if (existing) {
        if (emailConfirmationRequired) {
          await jsonResponse(route, 200, {
            user: toGoTrueUser(existing, false),
          });
          return true;
        }
        await jsonResponse(route, 400, {
          code: 'user_already_exists',
          message: 'User already registered',
        });
        return true;
      }

      const newUser: MockUser = {
        id: nextId('user'),
        email,
        password,
        confirmed: !emailConfirmationRequired,
        username,
      };
      users.set(newUser.id, newUser);
      profiles.push({
        id: newUser.id,
        full_name: null,
        username,
        created_at: nextTimestamp(),
      });

      if (emailConfirmationRequired) {
        await jsonResponse(route, 200, {
          user: toGoTrueUser(newUser, true),
        });
        return true;
      }

      await jsonResponse(route, 200, issueSession(newUser));
      return true;
    }

    if (method === 'POST' && path === '/auth/v1/token') {
      const grantType = url.searchParams.get('grant_type');
      const body = parseJsonBody(request);

      if (grantType === 'password') {
        const email = typeof body.email === 'string' ? body.email.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';

        const user = findUserByEmail(email);
        if (!user || user.password !== password) {
          await jsonResponse(route, 400, {
            code: 'invalid_credentials',
            message: 'Invalid login credentials',
          });
          return true;
        }

        if (!user.confirmed) {
          await jsonResponse(route, 400, {
            code: 'email_not_confirmed',
            message: 'Email not confirmed',
          });
          return true;
        }

        await jsonResponse(route, 200, issueSession(user));
        return true;
      }

      if (grantType === 'refresh_token') {
        const refreshToken =
          typeof body.refresh_token === 'string' ? body.refresh_token : '';

        let matchedSession: MockSessionEntry | undefined;
        for (const entry of sessions.values()) {
          if (entry.refreshToken === refreshToken) {
            matchedSession = entry;
            break;
          }
        }

        if (!matchedSession) {
          await jsonResponse(route, 400, {
            code: 'refresh_token_not_found',
            message: 'Invalid Refresh Token',
          });
          return true;
        }

        const user = users.get(matchedSession.userId);
        if (!user) {
          await jsonResponse(route, 400, {
            code: 'user_not_found',
            message: 'User not found',
          });
          return true;
        }

        sessions.delete(matchedSession.accessToken);
        await jsonResponse(route, 200, issueSession(user));
        return true;
      }
    }

    if (method === 'GET' && path === '/auth/v1/user') {
      const caller = resolveCallerUser(request);
      if (!caller) {
        await jsonResponse(route, 403, {
          code: 'session_not_found',
          message: 'Session from session_id claim in JWT does not exist',
        });
        return true;
      }

      await jsonResponse(route, 200, toGoTrueUser(caller));
      return true;
    }

    if (method === 'POST' && path === '/auth/v1/logout') {
      const token = getBearerToken(request);
      if (token) {
        sessions.delete(token);
      }
      await route.fulfill({ status: 204, body: '' });
      return true;
    }

    return false;
  }

  async function handleRest(
    route: Route,
    request: Request,
    url: URL,
  ): Promise<boolean> {
    const method = request.method();
    const path = url.pathname;
    const caller = resolveCallerUser(request);

    if (path === '/rest/v1/profiles' && method === 'GET') {
      if (!caller) {
        await jsonResponse(route, 401, {
          code: '42501',
          message: 'Authentication required',
          details: null,
          hint: null,
        });
        return true;
      }

      const idFilter = parseEqFilter(url.searchParams, 'id');
      const ownProfiles = profiles
        .filter((profile) => {
          if (profile.id !== caller.id) return false;
          if (idFilter && profile.id !== idFilter) return false;
          return true;
        })
        .map((profile) => ({
          id: profile.id,
          username: profile.username,
          full_name: profile.full_name,
          created_at: profile.created_at,
        }));

      await jsonResponse(route, 200, ownProfiles);
      return true;
    }

    if (path === '/rest/v1/rpc/get_available_items' && method === 'POST') {
      if (!caller) {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Authentication required',
          details: null,
          hint: null,
        });
        return true;
      }

      const available: AvailableItem[] = items
        .filter((item) => item.status === 'open' || item.status === 'matched')
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((item) => ({
          id: item.id,
          item_name: item.item_name,
          category: item.category,
          description: item.description,
          image_url: item.image_url,
          location: item.location,
          report_date: item.report_date,
          item_type: item.item_type,
          status: item.status,
          created_at: item.created_at,
          is_owner: item.user_id === caller.id,
        }));

      await jsonResponse(route, 200, available);
      return true;
    }

    if (path === '/rest/v1/items' && method === 'GET') {
      if (!caller) {
        await jsonResponse(route, 401, {
          code: '42501',
          message: 'Authentication required',
          details: null,
          hint: null,
        });
        return true;
      }

      const ownItems = items
        .filter((item) => item.user_id === caller.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));

      await jsonResponse(route, 200, ownItems);
      return true;
    }

    if (path === '/rest/v1/items' && method === 'POST') {
      if (!caller) {
        await jsonResponse(route, 401, {
          code: '42501',
          message: 'new row violates row-level security policy for table "items"',
          details: null,
          hint: null,
        });
        return true;
      }

      const body = parseJsonBody(request);

      if ('status' in body || 'id' in body || 'created_at' in body) {
        await jsonResponse(route, 403, {
          code: '42501',
          message: 'permission denied for table items',
          details: null,
          hint: null,
        });
        return true;
      }

      if (body.user_id !== caller.id) {
        await jsonResponse(route, 403, {
          code: '42501',
          message: 'new row violates row-level security policy for table "items"',
          details: null,
          hint: null,
        });
        return true;
      }

      const itemName =
        typeof body.item_name === 'string' ? body.item_name.trim() : '';
      const category =
        typeof body.category === 'string' ? body.category.trim() : '';
      const description =
        typeof body.description === 'string' ? body.description.trim() : '';
      const location =
        typeof body.location === 'string' ? body.location.trim() : '';
      const reportDate =
        typeof body.report_date === 'string' ? body.report_date.trim() : '';
      const itemType = body.item_type;

      if (
        !itemName ||
        !category ||
        !description ||
        !location ||
        !reportDate ||
        (itemType !== 'lost' && itemType !== 'found')
      ) {
        await jsonResponse(route, 400, {
          code: '23514',
          message: 'new row violates check constraint on table "items"',
          details: null,
          hint: null,
        });
        return true;
      }

      const record: ItemRecord = {
        id: nextId('item'),
        user_id: caller.id,
        item_name: itemName,
        category,
        description,
        image_url:
          typeof body.image_url === 'string' ? body.image_url : null,
        location,
        report_date: reportDate,
        item_type: itemType,
        status: 'open',
        created_at: nextTimestamp(),
      };
      items.push(record);

      const accept = request.headers()['accept'] ?? '';
      const payload = accept.includes('application/vnd.pgrst.object+json')
        ? record
        : [record];
      await jsonResponse(route, 201, payload);
      return true;
    }

    if (path === '/rest/v1/items' && method === 'PATCH') {
      if (!caller) {
        await jsonResponse(route, 401, {
          code: '42501',
          message: 'Authentication required',
          details: null,
          hint: null,
        });
        return true;
      }

      const body = parseJsonBody(request);
      if ('status' in body || 'id' in body || 'user_id' in body || 'created_at' in body) {
        await jsonResponse(route, 403, {
          code: '42501',
          message: 'permission denied for table items',
          details: null,
          hint: null,
        });
        return true;
      }

      const itemIdFilter = parseEqFilter(url.searchParams, 'id');
      const updated: ItemRecord[] = [];
      for (const item of items) {
        if (
          item.user_id === caller.id &&
          (item.status === 'open' || item.status === 'matched') &&
          (!itemIdFilter || item.id === itemIdFilter)
        ) {
          if (typeof body.item_name === 'string') item.item_name = body.item_name.trim();
          if (typeof body.description === 'string') item.description = body.description.trim();
          if (typeof body.location === 'string') item.location = body.location.trim();
          updated.push(item);
        }
      }

      await jsonResponse(route, 200, updated);
      return true;
    }

    if (path === '/rest/v1/items' && method === 'DELETE') {
      if (!caller) {
        await jsonResponse(route, 401, {
          code: '42501',
          message: 'Authentication required',
          details: null,
          hint: null,
        });
        return true;
      }

      const itemIdFilter = parseEqFilter(url.searchParams, 'id');
      const deleted: ItemRecord[] = [];
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const item = items[i];
        const hasClaims = claims.some((c) => c.item_id === item.id);
        if (
          item.user_id === caller.id &&
          item.status === 'open' &&
          !hasClaims &&
          (!itemIdFilter || item.id === itemIdFilter)
        ) {
          deleted.push(item);
          items.splice(i, 1);
        }
      }

      await jsonResponse(route, 200, deleted);
      return true;
    }

    if (path === '/rest/v1/claims' && method === 'GET') {
      if (!caller) {
        await jsonResponse(route, 401, {
          code: '42501',
          message: 'Authentication required',
          details: null,
          hint: null,
        });
        return true;
      }

      const itemsById = new Map(items.map((item) => [item.id, item]));
      const visible = claims
        .filter((claim) => {
          if (claim.claimant_id === caller.id) return true;
          const parentItem = itemsById.get(claim.item_id);
          return parentItem?.user_id === caller.id;
        })
        .sort((a, b) => b.created_at.localeCompare(a.created_at));

      await jsonResponse(route, 200, visible);
      return true;
    }

    if (path === '/rest/v1/claims' && method === 'POST') {
      if (!caller) {
        await jsonResponse(route, 401, {
          code: '42501',
          message: 'new row violates row-level security policy for table "claims"',
          details: null,
          hint: null,
        });
        return true;
      }

      const body = parseJsonBody(request);

      if ('id' in body || 'status' in body || 'created_at' in body) {
        await jsonResponse(route, 403, {
          code: '42501',
          message: 'permission denied for table claims',
          details: null,
          hint: null,
        });
        return true;
      }

      if (body.claimant_id !== caller.id) {
        await jsonResponse(route, 403, {
          code: '42501',
          message: 'new row violates row-level security policy for table "claims"',
          details: null,
          hint: null,
        });
        return true;
      }

      if (!isNonEmptyVerificationAnswers(body.verification_answers)) {
        await jsonResponse(route, 400, {
          code: '23514',
          message:
            'new row for relation "claims" violates check constraint "claims_non_empty_verification_answers"',
          details: null,
          hint: null,
        });
        return true;
      }

      const itemId = typeof body.item_id === 'string' ? body.item_id : '';
      const targetItem = items.find((item) => item.id === itemId);

      if (
        !targetItem ||
        targetItem.user_id === caller.id ||
        (targetItem.status !== 'open' && targetItem.status !== 'matched')
      ) {
        await jsonResponse(route, 403, {
          code: '42501',
          message: 'new row violates row-level security policy for table "claims"',
          details: null,
          hint: null,
        });
        return true;
      }

      const duplicate = claims.some(
        (c) => c.item_id === itemId && c.claimant_id === caller.id,
      );
      if (duplicate) {
        await jsonResponse(route, 409, {
          code: '23505',
          message:
            'duplicate key value violates unique constraint "claims_unique_item_claimant"',
          details: null,
          hint: null,
        });
        return true;
      }

      const claim: ClaimRecord = {
        id: nextId('claim'),
        item_id: itemId,
        claimant_id: caller.id,
        verification_answers:
          body.verification_answers as ClaimRecord['verification_answers'],
        status: 'pending',
        created_at: nextTimestamp(),
      };
      claims.push(claim);

      const accept = request.headers()['accept'] ?? '';
      const payload = accept.includes('application/vnd.pgrst.object+json')
        ? claim
        : [claim];
      await jsonResponse(route, 201, payload);
      return true;
    }

    if (path === '/rest/v1/claims' && method === 'DELETE') {
      if (!caller) {
        await jsonResponse(route, 401, {
          code: '42501',
          message: 'Authentication required',
          details: null,
          hint: null,
        });
        return true;
      }

      const filterId = parseEqFilter(url.searchParams, 'id');
      const filterClaimantId = parseEqFilter(url.searchParams, 'claimant_id');
      const filterStatus = parseEqFilter(url.searchParams, 'status');

      const deleted: Array<{ id: string }> = [];
      for (let i = claims.length - 1; i >= 0; i -= 1) {
        const claim = claims[i];
        const matchesRls =
          claim.claimant_id === caller.id && claim.status === 'pending';
        const matchesQuery =
          (filterId === null || claim.id === filterId) &&
          (filterClaimantId === null ||
            claim.claimant_id === filterClaimantId) &&
          (filterStatus === null || claim.status === filterStatus);

        if (matchesRls && matchesQuery) {
          claims.splice(i, 1);
          deleted.push({ id: claim.id });
        }
      }

      await jsonResponse(route, 200, deleted);
      return true;
    }

    if (path === '/rest/v1/rpc/review_claim' && method === 'POST') {
      if (!caller) {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Authentication required',
          details: null,
          hint: null,
        });
        return true;
      }

      const body = parseJsonBody(request);
      const claimId =
        typeof body.p_claim_id === 'string' ? body.p_claim_id : '';
      const decision = body.p_decision as ClaimStatus | undefined;

      if (!claimId) {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Claim ID is required',
          details: null,
          hint: null,
        });
        return true;
      }

      if (decision !== 'approved' && decision !== 'rejected') {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Decision must be approved or rejected',
          details: null,
          hint: null,
        });
        return true;
      }

      const targetClaim = claims.find((c) => c.id === claimId);
      if (!targetClaim) {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Claim not found',
          details: null,
          hint: null,
        });
        return true;
      }

      const parentItem = items.find((i) => i.id === targetClaim.item_id);
      if (!parentItem) {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Item not found',
          details: null,
          hint: null,
        });
        return true;
      }

      if (parentItem.user_id !== caller.id) {
        await jsonResponse(route, 403, {
          code: 'P0001',
          message: 'Only the item owner can review claims',
          details: null,
          hint: null,
        });
        return true;
      }

      if (parentItem.status !== 'open' && parentItem.status !== 'matched') {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message:
            'Claims can only be reviewed while the item is open or matched',
          details: null,
          hint: null,
        });
        return true;
      }

      if (targetClaim.status !== 'pending') {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Only pending claims can be reviewed',
          details: null,
          hint: null,
        });
        return true;
      }

      targetClaim.status = decision;

      if (decision === 'approved') {
        for (const other of claims) {
          if (
            other.item_id === parentItem.id &&
            other.id !== targetClaim.id &&
            other.status === 'pending'
          ) {
            other.status = 'rejected';
          }
        }
        parentItem.status = 'claimed';
      }

      await jsonResponse(route, 200, targetClaim);
      return true;
    }

    if (path === '/rest/v1/rpc/mark_item_recovered' && method === 'POST') {
      if (!caller) {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Authentication required',
          details: null,
          hint: null,
        });
        return true;
      }

      const body = parseJsonBody(request);
      const itemId = typeof body.p_item_id === 'string' ? body.p_item_id : '';

      if (!itemId) {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Item ID is required',
          details: null,
          hint: null,
        });
        return true;
      }

      const targetItem = items.find((i) => i.id === itemId);
      if (!targetItem) {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Item not found',
          details: null,
          hint: null,
        });
        return true;
      }

      if (targetItem.user_id !== caller.id) {
        await jsonResponse(route, 403, {
          code: 'P0001',
          message: 'Only the item owner can mark an item as recovered',
          details: null,
          hint: null,
        });
        return true;
      }

      if (targetItem.status !== 'claimed') {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message: 'Only claimed items can be marked as recovered',
          details: null,
          hint: null,
        });
        return true;
      }

      const hasApprovedClaim = claims.some(
        (c) => c.item_id === itemId && c.status === 'approved',
      );
      if (!hasApprovedClaim) {
        await jsonResponse(route, 400, {
          code: 'P0001',
          message:
            'An approved claim is required before marking an item recovered',
          details: null,
          hint: null,
        });
        return true;
      }

      targetItem.status = 'recovered';
      await jsonResponse(route, 200, targetItem);
      return true;
    }

    return false;
  }

  return {
    users,
    profiles,
    sessions,
    items,
    claims,
    setEmailConfirmationRequired(value: boolean) {
      emailConfirmationRequired = value;
    },
    async handleRoute(route: Route, request: Request): Promise<boolean> {
      const url = new URL(request.url());
      if (url.pathname.startsWith('/auth/v1/')) {
        return handleAuth(route, request, url);
      }
      if (url.pathname.startsWith('/rest/v1/')) {
        return handleRest(route, request, url);
      }
      return false;
    },
  };
}
