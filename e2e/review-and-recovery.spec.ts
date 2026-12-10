import { expect, test } from '@playwright/test';
import { signInAs, submitReport } from './helpers/authHelpers';
import { createMockSupabaseBackend } from './helpers/mockSupabase';
import {
  E2E_SUPABASE_ORIGIN,
  attachNetworkGuard,
} from './helpers/networkGuard';

test.describe('Multi-user claim review, competing rejection, and recovery', () => {
  test('User A approves User B claim, rejects User C competing claim, removes item from feed, and marks recovered', async ({
    browser,
  }) => {
    const backend = createMockSupabaseBackend();

    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const contextC = await browser.newContext();

    const guardA = await attachNetworkGuard(contextA, {
      onSupabaseRequest: backend.handleRoute,
    });
    const guardB = await attachNetworkGuard(contextB, {
      onSupabaseRequest: backend.handleRoute,
    });
    const guardC = await attachNetworkGuard(contextC, {
      onSupabaseRequest: backend.handleRoute,
    });

    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();
    const pageC = await contextC.newPage();

    try {
      // 1. User A creates a Found item
      await signInAs(pageA, 'alice@campus.edu', 'Password123!');
      await submitReport(pageA, {
        type: 'found',
        itemName: 'Silver MacBook Air',
        category: 'Electronics',
        location: 'Engineering Building Room 101',
        description: 'Found 13-inch laptop left near charging outlet',
      });

      // 2. User B submits a legitimate claim
      await signInAs(pageB, 'bob@campus.edu', 'Password123!');
      const reportsB = pageB.getByRole('region', {
        name: 'Available Campus Reports',
      });
      await reportsB
        .locator('article', { hasText: 'Silver MacBook Air' })
        .getByRole('button', { name: 'Claim This Item' })
        .click();

      const dialogB = pageB.getByRole('dialog');
      await dialogB
        .getByLabel(/Unique identifying features/)
        .fill('Space sticker on bottom case');
      await dialogB
        .getByLabel(/Contents, serial number suffix, or ownership proof/)
        .fill('Serial suffix 8842');
      await dialogB.getByRole('button', { name: 'Submit Claim' }).click();
      await expect(dialogB.getByRole('status')).toContainText(
        'Claim submitted for review',
      );
      await dialogB.getByRole('button', { name: 'Done' }).click();

      // 3. User C submits a competing claim
      await signInAs(pageC, 'carol@campus.edu', 'Password123!');
      const reportsC = pageC.getByRole('region', {
        name: 'Available Campus Reports',
      });
      await reportsC
        .locator('article', { hasText: 'Silver MacBook Air' })
        .getByRole('button', { name: 'Claim This Item' })
        .click();

      const dialogC = pageC.getByRole('dialog');
      await dialogC
        .getByLabel(/Unique identifying features/)
        .fill('No stickers anywhere');
      await dialogC
        .getByLabel(/Contents, serial number suffix, or ownership proof/)
        .fill('Serial suffix 0000');
      await dialogC.getByRole('button', { name: 'Submit Claim' }).click();
      await expect(dialogC.getByRole('status')).toContainText(
        'Claim submitted for review',
      );
      await dialogC.getByRole('button', { name: 'Done' }).click();

      // 4. Verify neither User B nor User C can review claims in UI or via direct RPC
      await expect(
        pageB
          .getByRole('region', { name: 'Incoming Claims on Your Items' })
          .getByText('No incoming claims yet'),
      ).toBeVisible();
      await expect(
        pageC
          .getByRole('region', { name: 'Incoming Claims on Your Items' })
          .getByText('No incoming claims yet'),
      ).toBeVisible();

      const bobClaimId = backend.claims.find(
        (c) => c.claimant_id === 'user-b',
      )!.id;

      for (const unauthorizedPage of [pageB, pageC]) {
        const rpcAttempt = await unauthorizedPage.evaluate(
          async ({ supabaseOrigin, targetClaimId }) => {
            const rawSession = localStorage.getItem('sb-e2e-auth-token');
            const parsed = rawSession ? JSON.parse(rawSession) : null;
            const res = await fetch(
              `${supabaseOrigin}/rest/v1/rpc/review_claim`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  apikey: 'e2e-anon-key-not-for-production',
                  Authorization: `Bearer ${parsed.access_token}`,
                },
                body: JSON.stringify({
                  p_claim_id: targetClaimId,
                  p_decision: 'approved',
                }),
              },
            );
            return { status: res.status, body: await res.json() };
          },
          { supabaseOrigin: E2E_SUPABASE_ORIGIN, targetClaimId: bobClaimId },
        );

        expect(rpcAttempt.status).toBe(403);
        expect(rpcAttempt.body.message).toBe(
          'Only the item owner can review claims',
        );
      }

      // 5. User A refreshes and approves User B's claim
      await pageA.reload();

      const incomingA = pageA.getByRole('region', {
        name: 'Incoming Claims on Your Items',
      });
      await expect(incomingA).toContainText('2 pending review');

      const bobClaimCardA = incomingA.locator('article', {
        hasText: 'Space sticker on bottom case',
      });
      const carolClaimCardA = incomingA.locator('article', {
        hasText: 'No stickers anywhere',
      });

      await expect(bobClaimCardA).toBeVisible();
      await expect(carolClaimCardA).toBeVisible();

      await bobClaimCardA.getByRole('button', { name: 'Approve' }).click();

      await expect(incomingA.getByRole('status')).toContainText(
        'Claim approved! Competing pending claims were rejected and the item is now marked Claimed.',
      );

      // 6. Verify competing claim became Rejected and item left available feed
      await expect(bobClaimCardA.getByText('Approved', { exact: true })).toBeVisible();
      await expect(carolClaimCardA.getByText('Rejected', { exact: true })).toBeVisible();
      await expect(incomingA.getByRole('button', { name: 'Approve' })).toHaveCount(
        0,
      );

      const reportsA = pageA.getByRole('region', {
        name: 'Available Campus Reports',
      });
      await expect(
        reportsA.getByText('No active reports on campus yet'),
      ).toBeVisible();

      // 7. Verify User B sees Approved and User C sees Rejected
      await pageB.reload();
      const myClaimsB = pageB.getByRole('region', { name: 'My Claims' });
      await expect(myClaimsB.getByText('Approved', { exact: true })).toBeVisible();
      await expect(
        myClaimsB.getByText(
          /Your ownership claim was approved\. Please coordinate a safe campus pickup/,
        ),
      ).toBeVisible();
      await expect(
        myClaimsB.getByRole('button', { name: 'Withdraw' }),
      ).toHaveCount(0);

      await pageC.reload();
      const myClaimsC = pageC.getByRole('region', { name: 'My Claims' });
      await expect(myClaimsC.getByText('Rejected', { exact: true })).toBeVisible();

      // 8. User A marks the claimed item as Recovered
      const recoveryA = pageA.getByRole('region', {
        name: 'Recovery Tracking',
      });
      const recoveryCard = recoveryA.locator('article', {
        hasText: 'Silver MacBook Air',
      });
      await expect(recoveryCard).toBeVisible();
      await expect(recoveryA.getByText('1 claimed')).toBeVisible();

      await recoveryCard
        .getByRole('button', { name: 'Mark as Recovered' })
        .click();

      await expect(recoveryA.getByRole('status')).toContainText(
        '"Silver MacBook Air" has been marked as Recovered.',
      );
      await expect(recoveryA.getByText('0 claimed')).toBeVisible();
      await expect(recoveryA.getByText('1 recovered')).toBeVisible();
      await expect(
        recoveryCard.getByRole('button', { name: 'Mark as Recovered' }),
      ).toHaveCount(0);

      expect(backend.items[0].status).toBe('recovered');

      guardA.assertNoBlockedRequests();
      guardB.assertNoBlockedRequests();
      guardC.assertNoBlockedRequests();
    } finally {
      await contextA.close();
      await contextB.close();
      await contextC.close();
    }
  });

  test('rejecting a single claim leaves the item open and unrecovered', async ({
    browser,
  }) => {
    const backend = createMockSupabaseBackend({
      items: [
        {
          id: 'item-1',
          user_id: 'user-a',
          item_name: 'Water Bottle',
          category: 'Water Bottles & Personal Items',
          description: 'Stainless bottle left in gym',
          image_url: null,
          location: 'Campus Gym',
          report_date: '2026-12-10',
          item_type: 'found',
          status: 'open',
          created_at: '2026-12-10T10:00:00Z',
        },
      ],
      claims: [
        {
          id: 'claim-1',
          item_id: 'item-1',
          claimant_id: 'user-b',
          verification_answers: {
            identifying_features: 'Wrong color cap',
            contents_or_proof: 'No stickers',
          },
          status: 'pending',
          created_at: '2026-12-10T11:00:00Z',
        },
      ],
    });

    const contextA = await browser.newContext();
    const guardA = await attachNetworkGuard(contextA, {
      onSupabaseRequest: backend.handleRoute,
    });
    const pageA = await contextA.newPage();

    try {
      await signInAs(pageA, 'alice@campus.edu', 'Password123!');

      const incomingA = pageA.getByRole('region', {
        name: 'Incoming Claims on Your Items',
      });
      await incomingA.getByRole('button', { name: 'Reject' }).click();

      await expect(incomingA.getByRole('status')).toContainText(
        'Claim rejected. Your item remains open for other verification requests.',
      );
      await expect(
        pageA
          .getByRole('region', { name: 'Available Campus Reports' })
          .getByRole('heading', { name: 'Water Bottle' }),
      ).toBeVisible();
      expect(backend.items[0].status).toBe('open');
      expect(backend.claims[0].status).toBe('rejected');

      guardA.assertNoBlockedRequests();
    } finally {
      await contextA.close();
    }
  });

  test('enforces cross-account RLS isolation, unauthenticated rejection, and invalid state transition blocks', async ({
    browser,
  }) => {
    const backend = createMockSupabaseBackend({
      users: [
        {
          id: 'user-a',
          email: 'alice@campus.edu',
          password: 'Password123!',
          confirmed: true,
          username: 'Alice',
        },
        {
          id: 'user-b',
          email: 'bob@campus.edu',
          password: 'Password123!',
          confirmed: true,
          username: 'Bob',
        },
      ],
      items: [
        {
          id: 'item-bob-1',
          user_id: 'user-b',
          item_name: 'Graphing Calculator',
          category: 'Electronics',
          description: 'TI-84 found in Math Hall',
          image_url: null,
          location: 'Math Hall',
          report_date: '2026-12-10',
          item_type: 'found',
          status: 'open',
          created_at: '2026-12-10T10:00:00Z',
        },
      ],
    });

    const contextAnon = await browser.newContext();
    const contextA = await browser.newContext();
    const guardAnon = await attachNetworkGuard(contextAnon, {
      onSupabaseRequest: backend.handleRoute,
    });
    const guardA = await attachNetworkGuard(contextA, {
      onSupabaseRequest: backend.handleRoute,
    });
    const pageAnon = await contextAnon.newPage();
    const pageA = await contextA.newPage();

    try {
      await pageAnon.goto('/');

      // 1. Unauthenticated access to protected endpoints is rejected
      const anonStatuses = await pageAnon.evaluate(
        async ({ supabaseOrigin }) => {
          const headers = {
            'Content-Type': 'application/json',
            apikey: 'e2e-anon-key-not-for-production',
          };
          const [rpcRes, itemsRes, claimsRes, profilesRes] = await Promise.all([
            fetch(`${supabaseOrigin}/rest/v1/rpc/get_available_items`, {
              method: 'POST',
              headers,
            }),
            fetch(`${supabaseOrigin}/rest/v1/items`, { headers }),
            fetch(`${supabaseOrigin}/rest/v1/claims`, { headers }),
            fetch(`${supabaseOrigin}/rest/v1/profiles`, { headers }),
          ]);
          return {
            rpc: rpcRes.status,
            items: itemsRes.status,
            claims: claimsRes.status,
            profiles: profilesRes.status,
          };
        },
        { supabaseOrigin: E2E_SUPABASE_ORIGIN },
      );

      expect(anonStatuses.rpc).toBe(400);
      expect(anonStatuses.items).toBe(401);
      expect(anonStatuses.claims).toBe(401);
      expect(anonStatuses.profiles).toBe(401);

      // 2. User A cannot read User B's profile, spoof user_id, modify/delete User B's item, or skip recovery transitions
      await signInAs(pageA, 'alice@campus.edu', 'Password123!', 'Alice');

      const securityResults = await pageA.evaluate(
        async ({ supabaseOrigin }) => {
          const rawSession = localStorage.getItem('sb-e2e-auth-token');
          const token = rawSession ? JSON.parse(rawSession).access_token : '';
          const headers = {
            'Content-Type': 'application/json',
            apikey: 'e2e-anon-key-not-for-production',
            Authorization: `Bearer ${token}`,
          };

          const readOtherProfile = await fetch(
            `${supabaseOrigin}/rest/v1/profiles?id=eq.user-b`,
            { headers },
          );
          const otherProfileRows = await readOtherProfile.json();

          const spoofInsert = await fetch(`${supabaseOrigin}/rest/v1/items`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              user_id: 'user-b',
              item_name: 'Spoofed Item',
              category: 'Electronics',
              description: 'Spoofing another owner ID',
              location: 'Library',
              report_date: '2026-12-10',
              item_type: 'lost',
            }),
          });

          const patchOtherItem = await fetch(
            `${supabaseOrigin}/rest/v1/items?id=eq.item-bob-1`,
            {
              method: 'PATCH',
              headers,
              body: JSON.stringify({ item_name: 'Hijacked Item' }),
            },
          );
          const patchedRows = await patchOtherItem.json();

          const deleteOtherItem = await fetch(
            `${supabaseOrigin}/rest/v1/items?id=eq.item-bob-1`,
            {
              method: 'DELETE',
              headers,
            },
          );
          const deletedRows = await deleteOtherItem.json();

          const invalidRecover = await fetch(
            `${supabaseOrigin}/rest/v1/rpc/mark_item_recovered`,
            {
              method: 'POST',
              headers,
              body: JSON.stringify({ p_item_id: 'item-bob-1' }),
            },
          );

          return {
            otherProfileRows,
            spoofStatus: spoofInsert.status,
            patchedRows,
            deletedRows,
            invalidRecoverStatus: invalidRecover.status,
          };
        },
        { supabaseOrigin: E2E_SUPABASE_ORIGIN },
      );

      expect(securityResults.otherProfileRows).toEqual([]);
      expect(securityResults.spoofStatus).toBe(403);
      expect(securityResults.patchedRows).toEqual([]);
      expect(securityResults.deletedRows).toEqual([]);
      expect(securityResults.invalidRecoverStatus).toBe(403);
      expect(backend.items[0].item_name).toBe('Graphing Calculator');
      expect(backend.items).toHaveLength(1);

      guardAnon.assertNoBlockedRequests();
      guardA.assertNoBlockedRequests();
    } finally {
      await contextAnon.close();
      await contextA.close();
    }
  });
});
