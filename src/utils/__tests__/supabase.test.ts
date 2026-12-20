import { describe, it, expect, jest, afterEach } from '@jest/globals';

const createClient = jest.fn<(url: string, key: string) => object>(() => ({}));
jest.mock('@supabase/supabase-js', () => ({ createClient }));

const ORIGINAL_ENV = { ...process.env };

// The client is created at module load, so each test re-imports the module
// fresh after setting up process.env.
async function loadModule() {
  jest.resetModules();
  return import('@/utils/supabase');
}

describe('Supabase Utils', () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    createClient.mockClear();
  });

  it('exports a supabase client', async () => {
    const { supabase } = await loadModule();
    expect(supabase).toBeDefined();
    expect(typeof supabase).toBe('object');
  });

  it.each(['development', 'production', 'test'])(
    'uses the main Supabase project when NODE_ENV is %s',
    async (nodeEnv) => {
      (process.env as Record<string, string>).NODE_ENV = nodeEnv;
      // The old dev-project variables (removed in WEB-321) must be ignored.
      process.env.NEXT_PUBLIC_SUPABASE_DEV_URL = 'https://dev.supabase.co';
      process.env.NEXT_PUBLIC_SUPABASE_DEV_ANON_KEY = 'dev-anon-key';
      await loadModule();
      expect(createClient).toHaveBeenCalledWith('https://test.supabase.co', 'test-anon-key');
    }
  );

  it('throws when the Supabase variables are missing', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    await expect(loadModule()).rejects.toThrow('Missing Supabase environment variables!');
  });
});
