import { expect, test } from '@playwright/test';
import { signInAs, submitReport } from './helpers/authHelpers';
import { createMockSupabaseBackend } from './helpers/mockSupabase';
import {
  E2E_SUPABASE_ORIGIN,
  attachNetworkGuard,
} from './helpers/networkGuard';

test.describe('Multi-user matching, private claims, withdrawal, and duplicate protection', () => {
  test('allows User B to claim User A found item, withdraw pending claim, keeps answers private from User C, and blocks duplicates', async ({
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
      // 1. User A signs in and creates a Found report
      await signInAs(pageA, 'alice@campus.edu', 'Password123!');
      await submitReport(pageA, {
        type: 'found',
        itemName: 'Blue Backpack',
        category: 'Bags & Backpacks',
        location: 'Main Library 2F',
        description: 'Found near study carrels with bottle pocket',
      });

      const reportsA = pageA.getByRole('region', {
        name: 'Available Campus Reports',
      });
      const cardA = reportsA.locator('article', {
        hasText: 'Blue Backpack',
      });
      await expect(cardA.getByText('Your report')).toBeVisible();
      await expect(
        cardA.getByRole('button', { name: 'Claim This Item' }),
      ).toHaveCount(0);

      // 2. User B signs in, creates a matching Lost report, and sees User A's Found item
      await signInAs(pageB, 'bob@campus.edu', 'Password123!');
      await submitReport(pageB, {
        type: 'lost',
        itemName: 'Navy Blue Backpack',
        category: 'Bags & Backpacks',
        location: 'Main Library Second Floor',
        description: 'Lost near study carrels with water bottle pocket',
      });

      const reportsB = pageB.getByRole('region', {
        name: 'Available Campus Reports',
      });
      const foundCardB = reportsB.locator('article', {
        has: pageB.getByRole('heading', { name: 'Blue Backpack', exact: true }),
      });
      const lostCardB = reportsB.locator('article', {
        has: pageB.getByRole('heading', {
          name: 'Navy Blue Backpack',
          exact: true,
        }),
      });

      await expect(foundCardB).toBeVisible();
      await expect(
        foundCardB.getByRole('button', { name: 'Claim This Item' }),
      ).toBeVisible();
      await expect(lostCardB.getByText('Your report')).toBeVisible();
      await expect(
        lostCardB.getByRole('button', { name: 'Claim This Item' }),
      ).toHaveCount(0);

      const matchesB = pageB.getByRole('region', {
        name: 'Possible Lost & Found Matches',
      });
      await expect(matchesB).toContainText('Blue Backpack');
      await expect(matchesB).toContainText('Navy Blue Backpack');

      // 3. User B submits a private ownership claim
      await foundCardB
        .getByRole('button', { name: 'Claim This Item' })
        .click();

      const claimDialog = pageB.getByRole('dialog');
      await expect(claimDialog).toBeVisible();
      await claimDialog
        .getByLabel(/Unique identifying features/)
        .fill('Red dragon keychain on front zipper');
      await claimDialog
        .getByLabel(/Contents, serial number suffix, or ownership proof/)
        .fill('Physics 101 textbook and TI-84 inside');
      await claimDialog
        .getByLabel(/Approximate time lost/)
        .fill('Around 3 PM');
      await claimDialog.getByRole('button', { name: 'Submit Claim' }).click();

      await expect(claimDialog.getByRole('status')).toContainText(
        'Claim submitted for review',
      );
      await claimDialog.getByRole('button', { name: 'Done' }).click();

      // 4. User B sees claim in My Claims and card status shows Pending
      const myClaimsB = pageB.getByRole('region', { name: 'My Claims' });
      await expect(myClaimsB.getByText('Pending', { exact: true })).toBeVisible();
      await expect(
        myClaimsB.getByText('Red dragon keychain on front zipper'),
      ).toBeVisible();
      await expect(foundCardB.getByText('Pending', { exact: true })).toBeVisible();
      await expect(
        foundCardB.getByRole('button', { name: 'Claim This Item' }),
      ).toHaveCount(0);

      // 5. User C (unrelated user) cannot see User B's private verification answers
      await signInAs(pageC, 'carol@campus.edu', 'Password123!');
      await expect(
        pageC.getByText('Red dragon keychain on front zipper'),
      ).toHaveCount(0);

      const carolClaimsFetch = await pageC.evaluate(async (supabaseOrigin) => {
        const rawSession = localStorage.getItem('sb-e2e-auth-token');
        const parsed = rawSession ? JSON.parse(rawSession) : null;
        const res = await fetch(`${supabaseOrigin}/rest/v1/claims?select=*`, {
          headers: {
            apikey: 'e2e-anon-key-not-for-production',
            Authorization: `Bearer ${parsed.access_token}`,
          },
        });
        return res.json();
      }, E2E_SUPABASE_ORIGIN);
      expect(carolClaimsFetch).toEqual([]);

      // 6. User B withdraws pending claim and item remains available
      await myClaimsB.getByRole('button', { name: 'Withdraw' }).click();
      await expect(myClaimsB.getByRole('status')).toContainText(
        'Pending claim withdrawn.',
      );
      await expect(myClaimsB.getByText('No claims submitted yet')).toBeVisible();
      await expect(
        foundCardB.getByRole('button', { name: 'Claim This Item' }),
      ).toBeVisible();
      expect(backend.claims).toHaveLength(0);

      // 7. Re-submit claim and verify duplicate claim protection at UI and backend level
      await foundCardB
        .getByRole('button', { name: 'Claim This Item' })
        .click();
      await claimDialog
        .getByLabel(/Unique identifying features/)
        .fill('Red dragon keychain on front zipper');
      await claimDialog
        .getByLabel(/Contents, serial number suffix, or ownership proof/)
        .fill('Physics 101 textbook and TI-84 inside');
      await claimDialog.getByRole('button', { name: 'Submit Claim' }).click();
      await claimDialog.getByRole('button', { name: 'Done' }).click();

      const itemId = backend.items.find(
        (i) => i.item_name === 'Blue Backpack',
      )!.id;
      const duplicateAttempt = await pageB.evaluate(
        async ({ supabaseOrigin, targetItemId }) => {
          const rawSession = localStorage.getItem('sb-e2e-auth-token');
          const parsed = rawSession ? JSON.parse(rawSession) : null;
          const res = await fetch(`${supabaseOrigin}/rest/v1/claims`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: 'e2e-anon-key-not-for-production',
              Authorization: `Bearer ${parsed.access_token}`,
              Prefer: 'return=representation',
              Accept: 'application/vnd.pgrst.object+json',
            },
            body: JSON.stringify({
              item_id: targetItemId,
              claimant_id: parsed.user.id,
              verification_answers: {
                identifying_features: 'Duplicate attempt',
                contents_or_proof: 'Duplicate attempt',
              },
            }),
          });
          return { status: res.status, body: await res.json() };
        },
        { supabaseOrigin: E2E_SUPABASE_ORIGIN, targetItemId: itemId },
      );

      expect(duplicateAttempt.status).toBe(409);
      expect(duplicateAttempt.body.code).toBe('23505');
      expect(backend.claims).toHaveLength(1);

      guardA.assertNoBlockedRequests();
      guardB.assertNoBlockedRequests();
      guardC.assertNoBlockedRequests();
    } finally {
      await contextA.close();
      await contextB.close();
      await contextC.close();
    }
  });
});
