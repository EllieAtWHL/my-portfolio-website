import fs from 'fs';
import path from 'path';
import { config } from '@/middleware';

function findRouteFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return findRouteFiles(full);
    return entry.name === 'route.ts' ? [full] : [];
  });
}

describe('middleware config.matcher', () => {
  it('scopes the auth middleware to the routes that consume the session', () => {
    expect(config.matcher).toEqual([
      '/spurs-women/admin/:path*',
      '/spurs-women/api/admin/:path*',
      '/spurs-women/profile/:path*',
    ]);
  });

  // The admin guard is applied by path prefix (WEB-70, WEB-255), so a route
  // handler with "admin" in its path anywhere else would be served unguarded.
  // The admin MCP server is the one exception: it sits outside the middleware
  // on purpose and checks its own bearer token (src/lib/mcp/admin-auth.ts).
  it('has no admin route handler outside the guarded prefixes', () => {
    const appDir = path.join(process.cwd(), 'src/app');
    const unguarded = findRouteFiles(appDir)
      .map((file) => '/' + path.relative(appDir, file).split(path.sep).join('/'))
      .filter((route) => /\/admin(\/|$)/.test(route))
      .filter(
        (route) =>
          !route.startsWith('/spurs-women/api/admin/') &&
          !route.startsWith('/spurs-women/admin/') &&
          route !== '/spurs-women/mcp/admin/route.ts'
      );

    expect(unguarded).toEqual([]);
  });
});
