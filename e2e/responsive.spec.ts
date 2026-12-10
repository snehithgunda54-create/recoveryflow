import { expect, test } from '@playwright/test';
import { signInAs } from './helpers/authHelpers';
import { createMockSupabaseBackend } from './helpers/mockSupabase';
import { attachNetworkGuard } from './helpers/networkGuard';

const viewports = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'desktop', width: 1280, height: 800 },
] as const;

for (const vp of viewports) {
  test.describe(`Responsive layout (${vp.name} ${vp.width}x${vp.height})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('renders public landing page, auth modal, and populated dashboard without horizontal overflow', async ({
      page,
      context,
    }) => {
      const backend = createMockSupabaseBackend({
        items: [
          {
            id: 'item-found-open',
            user_id: 'user-b',
            item_name: 'Blue Backpack',
            category: 'Bags & Backpacks',
            description: 'Found backpack with bottle pocket',
            image_url: null,
            location: 'Main Library 2F',
            report_date: '2026-12-10',
            item_type: 'found',
            status: 'open',
            created_at: '2026-12-10T10:00:00Z',
          },
          {
            id: 'item-lost-open',
            user_id: 'user-a',
            item_name: 'Navy Blue Backpack',
            category: 'Bags & Backpacks',
            description: 'Lost backpack with bottle pocket',
            image_url: null,
            location: 'Main Library Second Floor',
            report_date: '2026-12-10',
            item_type: 'lost',
            status: 'open',
            created_at: '2026-12-10T10:05:00Z',
          },
          {
            id: 'item-claimed-own',
            user_id: 'user-a',
            item_name: 'Silver Keys',
            category: 'Keys & Access Cards',
            description: 'Dorm keys on blue lanyard',
            image_url: null,
            location: 'Student Union',
            report_date: '2026-12-10',
            item_type: 'found',
            status: 'claimed',
            created_at: '2026-12-10T09:00:00Z',
          },
        ],
        claims: [
          {
            id: 'claim-own',
            item_id: 'item-found-open',
            claimant_id: 'user-a',
            verification_answers: {
              identifying_features: 'Tag on zipper',
              contents_or_proof: 'Notebook inside',
            },
            status: 'pending',
            created_at: '2026-12-10T11:00:00Z',
          },
          {
            id: 'claim-approved-on-keys',
            item_id: 'item-claimed-own',
            claimant_id: 'user-b',
            verification_answers: {
              identifying_features: 'Brass key + tag 14',
              contents_or_proof: 'Blue lanyard',
            },
            status: 'approved',
            created_at: '2026-12-10T09:30:00Z',
          },
        ],
      });

      const guard = await attachNetworkGuard(context, {
        onSupabaseRequest: backend.handleRoute,
      });

      const assertNoHorizontalOverflow = async () => {
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow).toBe(false);
      };

      // 1. Public landing page
      await page.goto('/');
      await expect(
        page.getByRole('heading', {
          name: /Recover lost belongings across campus/i,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Report Lost Item' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Report Found Item' }),
      ).toBeVisible();
      await assertNoHorizontalOverflow();

      // 2. Auth modal
      await page
        .getByRole('navigation', { name: 'Primary navigation' })
        .getByRole('button', { name: 'Sign In' })
        .click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByLabel('Campus or personal email'),
      ).toBeVisible();
      await expect(
        dialog.getByLabel('Password', { exact: true }),
      ).toBeVisible();
      await assertNoHorizontalOverflow();

      await dialog
        .getByRole('button', { name: 'Close authentication dialog' })
        .click();

      // 3. Authenticated dashboard
      await signInAs(page, 'alice@campus.edu', 'Password123!');
      await expect(
        page.getByRole('region', { name: 'Possible Lost & Found Matches' }),
      ).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'Available Campus Reports' }),
      ).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'Incoming Claims on Your Items' }),
      ).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'My Claims' }),
      ).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'Recovery Tracking' }),
      ).toBeVisible();
      await assertNoHorizontalOverflow();

      guard.assertNoBlockedRequests();
    });
  });
}
