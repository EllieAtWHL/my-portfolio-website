import { revalidateSiteTags, siteOrigin } from '../revalidate-site';

const fetchMock = jest.fn();
const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 });
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe('siteOrigin', () => {
  it('uses the live site in production', () => {
    expect(siteOrigin(env({ VERCEL_ENV: 'production', VERCEL_URL: 'x.vercel.app' }))).toBe('https://ellieatwhl.co.uk');
  });

  it("uses a preview's own deployment url", () => {
    expect(siteOrigin(env({ VERCEL_ENV: 'preview', VERCEL_URL: 'x.vercel.app' }))).toBe('https://x.vercel.app');
  });

  it('falls back to local dev', () => {
    expect(siteOrigin(env({}))).toBe('http://localhost:3000');
  });
});

describe('revalidateSiteTags', () => {
  it('posts the tags to the revalidate route with the cache API key, refusing redirects', async () => {
    await revalidateSiteTags(['media'], env({ CACHE_API_KEY: 'key' }));

    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3000/spurs-women/api/cache/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer key' },
      body: JSON.stringify({ tags: ['media'] }),
      redirect: 'manual',
      cache: 'no-store',
    });
  });

  it('sends the deployment protection bypass on a preview', async () => {
    await revalidateSiteTags(
      ['media'],
      env({
        CACHE_API_KEY: 'key',
        VERCEL_ENV: 'preview',
        VERCEL_URL: 'x.vercel.app',
        VERCEL_AUTOMATION_BYPASS_SECRET: 'bypass',
      })
    );

    expect(fetchMock.mock.calls[0][1].headers['x-vercel-protection-bypass']).toBe('bypass');
  });

  it('fails without the cache API key, without calling the site', async () => {
    await expect(revalidateSiteTags(['media'], env({}))).rejects.toThrow('CACHE_API_KEY');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails when the route does not succeed', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401 });

    await expect(revalidateSiteTags(['media'], env({ CACHE_API_KEY: 'key' }))).rejects.toThrow('401');
  });
});
