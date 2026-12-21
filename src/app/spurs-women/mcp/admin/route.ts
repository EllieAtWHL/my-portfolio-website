// Private admin Spurs Women MCP server (WEB-250). Only Ellie can connect:
// `claude mcp add --transport http spurs-women-admin https://<domain>/spurs-women/mcp/admin \
//    --header "Authorization: Bearer <MCP_ADMIN_TOKEN>"`.
// See reference/spurs-women/mcp/README.md.
//
// SECURITY: this route is OUTSIDE both admin middleware guards. The middleware
// matcher (src/middleware.ts) covers /spurs-women/admin/* and /api/admin/*,
// which authenticate by login cookie and redirect or reject token-only MCP
// clients, so the route sits at /spurs-women/mcp/admin instead and does its own
// bearer-token auth (src/lib/mcp/admin-auth.ts). Every request must pass that
// check before reaching the MCP handler - never add a code path around it.
//
// It serves the public server's read tools plus the write tools (WEB-251),
// which write with the service-role client through the WEB-83 admin services.
// This is the only module allowed to import write-tools.
import { createMcpHandler } from 'mcp-handler';
import { registerReadTools } from '@/lib/mcp/read-tools';
import { registerWriteTools } from '@/lib/mcp/write-tools';
import { isAuthorizedAdminRequest, unauthorizedResponse } from '@/lib/mcp/admin-auth';
import { rateLimitResponse } from '@/lib/rate-limit';

const mcpHandler = createMcpHandler((server) => {
  registerReadTools(server);
  registerWriteTools(server);
}, {
  serverInfo: { name: 'spurs-women-admin', version: '1.0.0' },
  instructions:
    'Private admin access to the unofficial Tottenham Hotspur Women fan site data: fixtures, results, ' +
    'line-ups, player stats, seasons, opponents and grounds. Use the search_* and list_seasons tools to ' +
    'find ids before calling the get_* tools, and get_leaderboard for rankings. List tools are paginated - ' +
    'check has_more and pass offset for the next page. The create_*, update_*, set_* and add_* tools write ' +
    'to the live site: always read first (look up ids, check the existing record and that you are not ' +
    'adding a duplicate), and confirm with the user before writing anything they did not ask for. Deletes ' +
    'are not available here; they are done in the admin UI.',
});

async function handler(request: Request): Promise<Response> {
  // Same budget as /api/admin/*. Checked before auth so token guessing is
  // throttled too. In-memory and per-instance (see src/lib/rate-limit.ts).
  const rateLimited = rateLimitResponse(request, {
    routeKey: 'mcp-admin',
    limit: 120,
    windowSeconds: 60,
  });
  if (rateLimited) {
    return rateLimited;
  }

  if (!isAuthorizedAdminRequest(request)) {
    return unauthorizedResponse();
  }

  const response = await mcpHandler(request);
  return request.method === 'POST' ? bufferedStream(response) : response;
}

/**
 * Reads a POST's streamed (SSE) reply to the end before returning it (WEB-329).
 * The MCP handler returns its Response straight away and runs the tool while
 * the stream is written, so a write tool's revalidateTag ran after this route
 * handler had finished, and Next.js dropped it: writes saved but the site kept
 * serving cached data. Waiting for the stream keeps the tool, and its cache
 * invalidation, inside the request. A POST's stream ends once the result is
 * sent, so this only delays the reply until the tool is done. GET (the
 * long-lived server-to-client stream) is passed through untouched.
 */
async function bufferedStream(response: Response): Promise<Response> {
  if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
    return response;
  }
  const body = await response.text();
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

export { handler as GET, handler as POST, handler as DELETE };
