import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('supabase client initialization', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock('@supabase/supabase-js');
  });

  it('throws a clear error listing both variables when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

    const createClient = vi.fn();
    vi.doMock('@supabase/supabase-js', () => ({ createClient }));

    await expect(import('./supabase')).rejects.toThrow(
      'Missing required Supabase environment variable(s): VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY. Please configure them in .env.local.',
    );
    expect(createClient).not.toHaveBeenCalled();
  });

  it('throws a clear error when VITE_SUPABASE_ANON_KEY is missing or whitespace', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://unit-test.supabase.invalid');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '   ');

    const createClient = vi.fn();
    vi.doMock('@supabase/supabase-js', () => ({ createClient }));

    await expect(import('./supabase')).rejects.toThrow(
      'Missing required Supabase environment variable(s): VITE_SUPABASE_ANON_KEY. Please configure them in .env.local.',
    );
    expect(createClient).not.toHaveBeenCalled();
  });

  it('creates and exports the Supabase client with trimmed env variables', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '  https://unit-test.supabase.invalid  ');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '  unit-test-anon-key  ');

    const fakeClient = { auth: {}, from: vi.fn(), rpc: vi.fn() };
    const createClient = vi.fn(() => fakeClient);
    vi.doMock('@supabase/supabase-js', () => ({ createClient }));

    const module = await import('./supabase');

    expect(createClient).toHaveBeenCalledTimes(1);
    expect(createClient).toHaveBeenCalledWith(
      'https://unit-test.supabase.invalid',
      'unit-test-anon-key',
    );
    expect(module.supabase).toBe(fakeClient);
  });
});
