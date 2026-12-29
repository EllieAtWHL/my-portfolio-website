import { SITE_URL } from '@/lib/site';

/**
 * Clears the site's cache tags by calling its own `/spurs-women/api/cache/revalidate`
 * route (WEB-330). `revalidateTag` called from inside an admin MCP tool has no
 * effect (WEB-329): the tool doesn't run in a request context Next.js flushes
 * revalidations from. A separate request to the site does.
 */
export async function revalidateSiteTags(tags: string[], env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const apiKey = env.CACHE_API_KEY;
  if (!apiKey) {
    throw new Error('CACHE_API_KEY is not set, so the cache cannot be refreshed');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  // Preview deployments sit behind Vercel deployment protection.
  if (env.VERCEL_ENV === 'preview' && env.VERCEL_AUTOMATION_BYPASS_SECRET) {
    headers['x-vercel-protection-bypass'] = env.VERCEL_AUTOMATION_BYPASS_SECRET;
  }

  // A redirect would drop the Authorization header, so treat one as a failure.
  const response = await fetch(`${siteOrigin(env)}/spurs-women/api/cache/revalidate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ tags }),
    redirect: 'manual',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Cache refresh failed: /spurs-women/api/cache/revalidate returned ${response.status}`);
  }
}

/** This deployment's own origin: the live site, a preview's own URL, or local dev. */
export function siteOrigin(env: NodeJS.ProcessEnv = process.env): string {
  if (env.VERCEL_ENV === 'production') return SITE_URL;
  if (env.VERCEL_URL) return `https://${env.VERCEL_URL}`;
  return `http://localhost:${env.PORT ?? 3000}`;
}
