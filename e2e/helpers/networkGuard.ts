import type { BrowserContext, Request, Route } from '@playwright/test';

export const E2E_APP_ORIGIN = 'http://127.0.0.1:5174';
export const E2E_SUPABASE_ORIGIN = 'https://e2e.supabase.invalid';

export type SupabaseRouteHandler = (
  route: Route,
  request: Request,
) => Promise<boolean> | boolean;

export interface NetworkGuardOptions {
  appOrigin?: string;
  supabaseOrigin?: string;
  onSupabaseRequest?: SupabaseRouteHandler;
}

export interface NetworkGuard {
  supabaseRequests: string[];
  blockedExternalRequests: string[];
  assertNoBlockedRequests: () => void;
}

export async function attachNetworkGuard(
  context: BrowserContext,
  options: NetworkGuardOptions = {},
): Promise<NetworkGuard> {
  const appOrigin = options.appOrigin ?? E2E_APP_ORIGIN;
  const supabaseOrigin = options.supabaseOrigin ?? E2E_SUPABASE_ORIGIN;

  const supabaseRequests: string[] = [];
  const blockedExternalRequests: string[] = [];

  await context.route('**/*', async (route) => {
    const request = route.request();
    const rawUrl = request.url();

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      blockedExternalRequests.push(rawUrl);
      await route.abort('blockedbyclient');
      return;
    }

    if (
      parsedUrl.protocol !== 'http:' &&
      parsedUrl.protocol !== 'https:'
    ) {
      await route.continue();
      return;
    }

    if (parsedUrl.origin === appOrigin) {
      await route.continue();
      return;
    }

    if (parsedUrl.origin === supabaseOrigin) {
      supabaseRequests.push(`${request.method()} ${rawUrl}`);

      if (options.onSupabaseRequest) {
        const handled = await options.onSupabaseRequest(route, request);
        if (handled) return;
      }

      await route.fulfill({
        status: 501,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Unmocked Supabase test request intercepted by network guard',
          url: rawUrl,
        }),
      });
      return;
    }

    // Fail-closed: block every unexpected external HTTP/HTTPS origin
    blockedExternalRequests.push(`${request.method()} ${rawUrl}`);
    await route.abort('blockedbyclient');
  });

  return {
    supabaseRequests,
    blockedExternalRequests,
    assertNoBlockedRequests() {
      if (blockedExternalRequests.length > 0) {
        throw new Error(
          `Blocked unexpected external request(s): ${blockedExternalRequests.join(', ')}`,
        );
      }
    },
  };
}
