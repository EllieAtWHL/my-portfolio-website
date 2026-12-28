// Read tools served only by the private admin MCP server (WEB-370), for
// lookups the public server must not offer.
//
// SECURITY: these read with the service-role client (via the admin services).
// Like write-tools.ts, only src/app/spurs-women/mcp/admin/route.ts may import
// this module, behind its bearer-token check. A Jest test
// (src/app/spurs-women/mcp/__tests__/routes.test.ts) asserts the public route
// never loads it.
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { findAllStadiums } from '@/lib/admin/services';
import {
  callReadTool,
  defineTool,
  matchesQuery,
  paginate,
  pagingShape,
  searchQuery,
  type ReadTool,
} from './read-tools';

const searchAllStadiumsTool = defineTool({
  name: 'search_all_stadiums',
  title: 'Search all grounds',
  description:
    'Find any ground on record by name (including sponsored and former names) or city: the Spurs Women grounds ' +
    'and the Groundhopper-only ones (spurs_women: false) that search_stadiums leaves out. ' +
    "Returns each ground's id (for create_match's stadium_id, update_stadium and add_stadium_name) and its " +
    'name_history: every recorded name with its dates and name_id (for update_stadium_name). ' +
    'Reads the live data, so it also finds a ground created earlier in this session. Search here before ' +
    "create_stadium so you don't add a duplicate. get_stadium only works for Spurs Women grounds.",
  inputSchema: z.object({ query: searchQuery, ...pagingShape }),
  handler: async ({ query, limit, offset }) => {
    const found = (await findAllStadiums()).filter((stadium) =>
      matchesQuery(query, stadium.name, stadium.city, ...stadium.other_names)
    );
    return paginate(found, { limit, offset });
  },
});

export const adminReadTools: ReadTool[] = [searchAllStadiumsTool];

export function registerAdminReadTools(server: McpServer): void {
  for (const tool of adminReadTools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      (args: unknown) => callReadTool(tool, args)
    );
  }
}
