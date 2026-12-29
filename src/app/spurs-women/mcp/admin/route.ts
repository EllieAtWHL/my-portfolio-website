// Private admin Spurs Women MCP server (WEB-250). Only Ellie can connect:
// `claude mcp add --transport http spurs-women-admin https://<domain>/spurs-women/mcp/admin \
//    --header "Authorization: Bearer <MCP_ADMIN_TOKEN>"`.
// See reference/spurs-women/mcp/README.md.
//
// SECURITY: this route is OUTSIDE both admin middleware guards. The middleware
// matcher (src/middleware.ts) covers /spurs-women/admin/* and /spurs-women/api/admin/*,
// which authenticate by login cookie and redirect or reject token-only MCP
// clients, so the route sits at /spurs-women/mcp/admin instead and does its own
// bearer-token auth (src/lib/mcp/admin-auth.ts). Every request must pass that
// check before reaching the MCP handler - never add a code path around it.
//
// It serves the public server's read tools plus the write tools (WEB-251),
// which write with the service-role client through the WEB-83 admin services.
// It also serves admin-only read tools (WEB-370), such as a ground search that
// includes the Groundhopper-only grounds. This is the only module allowed to
// import write-tools or admin-read-tools.
import { createMcpHandler } from 'mcp-handler';
import { registerReadTools } from '@/lib/mcp/read-tools';
import { registerWriteTools } from '@/lib/mcp/write-tools';
import { registerAdminReadTools } from '@/lib/mcp/admin-read-tools';
import { isAuthorizedAdminRequest, unauthorizedResponse } from '@/lib/mcp/admin-auth';
import { rateLimitResponse } from '@/lib/rate-limit';

const mcpHandler = createMcpHandler(
  (server) => {
    registerReadTools(server);
    registerAdminReadTools(server);
    registerWriteTools(server);
  },
  {
    serverInfo: { name: 'spurs-women-admin', version: '1.0.0' },
    instructions:
      'Private admin access to the unofficial Tottenham Hotspur Women fan site data: fixtures, results, ' +
      'line-ups, player stats, seasons, opponents and grounds. Use the search_* and list_seasons tools to ' +
      'find ids before calling the get_* tools, and get_leaderboard for rankings. List tools are paginated - ' +
      'check has_more and pass offset for the next page. The create_*, update_*, set_* and add_* tools write ' +
      'to the live site: always read first (look up ids, check the existing record and that you are not ' +
      'adding a duplicate), and confirm with the user before writing anything they did not ask for. Deletes ' +
      'are not available here; they are done in the admin UI.',
  }
);

async function handler(request: Request): Promise<Response> {
  // Same budget as /spurs-women/api/admin/*. Checked before auth so token guessing is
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

  return mcpHandler(request);
}

export { handler as GET, handler as POST, handler as DELETE };
