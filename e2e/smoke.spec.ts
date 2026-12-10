import { expect, test } from '@playwright/test';
import {
  E2E_SUPABASE_ORIGIN,
  attachNetworkGuard,
} from './helpers/networkGuard';

test.describe('RecoveryFlow E2E smoke & isolation', () => {
  test('loads the public landing page using dummy test env and blocks external requests', async ({
    page,
    context,
  }) => {
    const guard = await attachNetworkGuard(context);

    await page.goto('/');

    await expect(page).toHaveTitle(/RecoveryFlow/i);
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
    await expect(
      page.getByRole('heading', {
        name: /A simple path back to your belongings/i,
      }),
    ).toBeVisible();

    // Verify Vite served the dummy test Supabase env and not a real .supabase.co URL
    const supabaseClientModule = await page.request.get('/src/lib/supabase.ts');
    expect(supabaseClientModule.ok()).toBe(true);
    const moduleSource = await supabaseClientModule.text();
    expect(moduleSource).toContain(E2E_SUPABASE_ORIGIN);
    expect(moduleSource).toContain('e2e-anon-key-not-for-production');
    expect(moduleSource).not.toMatch(/\.supabase\.co/i);

    // Verify the network guard intercepts dummy Supabase requests and aborts external URLs
    const probeResult = await page.evaluate(async (supabaseOrigin) => {
      const mockResponse = await fetch(`${supabaseOrigin}/rest/v1/items`, {
        method: 'GET',
      });
      const mockBody = await mockResponse.json();

      let externalBlocked = false;
      try {
        await fetch('https://example.com/health');
      } catch {
        externalBlocked = true;
      }

      return {
        mockStatus: mockResponse.status,
        mockError: mockBody.error as string,
        externalBlocked,
      };
    }, E2E_SUPABASE_ORIGIN);

    expect(probeResult.mockStatus).toBe(501);
    expect(probeResult.mockError).toContain('Unmocked Supabase test request');
    expect(probeResult.externalBlocked).toBe(true);
    expect(guard.supabaseRequests).toContain(
      `GET ${E2E_SUPABASE_ORIGIN}/rest/v1/items`,
    );
    expect(guard.blockedExternalRequests).toContain(
      'GET https://example.com/health',
    );
  });
});
