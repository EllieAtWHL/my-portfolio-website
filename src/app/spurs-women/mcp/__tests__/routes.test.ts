/**
 * @jest-environment node
 */
// Guard for WEB-251: the write tools are served by the private admin MCP
// server only, never by the public one. Loads each real route module with
// mcp-handler (ESM-only) replaced by a stub that captures the route's tool
// registration callback - the same list tools/list serves - and runs it
// against a fake server.

jest.mock('mcp-handler', () => ({
  createMcpHandler: jest.fn(() => jest.fn()),
}));
// The tools' data sources; nothing here may reach Supabase.
jest.mock('@/lib/data/matches', () => ({}));
jest.mock('@/lib/data/players', () => ({}));
jest.mock('@/lib/data/seasons', () => ({}));
jest.mock('@/lib/data/teams', () => ({}));
jest.mock('@/lib/data/stadiums', () => ({}));
jest.mock('@/lib/data/media', () => ({}));
jest.mock('@/lib/data/news', () => ({}));
jest.mock('@/lib/admin/services', () => ({}));

type Init = (server: { registerTool: jest.Mock }) => void;

/** Loads a route in a fresh module registry; reports its tools and whether write-tools was loaded. */
function loadRoute(path: string) {
  let loadedWriteTools = false;
  let toolNames: string[] = [];

  jest.isolateModules(() => {
    jest.doMock('@/lib/mcp/write-tools', () => {
      loadedWriteTools = true;
      return jest.requireActual('@/lib/mcp/write-tools');
    });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createMcpHandler } = require('mcp-handler') as { createMcpHandler: jest.Mock };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require(path);

    const init = createMcpHandler.mock.calls[0][0] as Init;
    const registerTool = jest.fn();
    init({ registerTool });
    toolNames = registerTool.mock.calls.map(([name]) => name as string);
  });

  return { loadedWriteTools, toolNames };
}

const { writeTools } = jest.requireActual('@/lib/mcp/write-tools') as typeof import('@/lib/mcp/write-tools');
const writeToolNames = writeTools.map((tool) => tool.name);

describe('MCP routes', () => {
  it('the public server lists only read tools and never loads write-tools', () => {
    const { loadedWriteTools, toolNames } = loadRoute('../route');

    expect(loadedWriteTools).toBe(false);
    expect(toolNames.length).toBeGreaterThan(0);
    for (const name of toolNames) {
      expect(name).toMatch(/^(get|list|search)_/);
      expect(writeToolNames).not.toContain(name);
    }
  });

  it('the admin server lists the read tools and every write tool', () => {
    const publicTools = loadRoute('../route').toolNames;
    const { loadedWriteTools, toolNames } = loadRoute('../admin/route');

    expect(loadedWriteTools).toBe(true);
    expect(toolNames).toEqual(expect.arrayContaining([...publicTools, ...writeToolNames]));
    expect(toolNames).toHaveLength(publicTools.length + writeToolNames.length);
  });
});
