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

type Init = (server: { registerTool: jest.Mock }) => void;

// The write-capable modules: the write tools, the admin services they call,
// and the service-role client itself. The public route must load none of them.
const PRIVILEGED_MODULES = ['@/lib/mcp/write-tools', '@/lib/admin/services', '@/lib/admin-api'] as const;

/** Loads a route in a fresh module registry; reports its tools and which privileged modules it loaded. */
function loadRoute(path: string) {
  const loaded = new Set<string>();
  let toolNames: string[] = [];

  jest.isolateModules(() => {
    // A mock factory runs when (and only when) something requires the module.
    jest.doMock('@/lib/mcp/write-tools', () => {
      loaded.add('@/lib/mcp/write-tools');
      return jest.requireActual('@/lib/mcp/write-tools');
    });
    jest.doMock('@/lib/admin/services', () => {
      loaded.add('@/lib/admin/services');
      return {};
    });
    jest.doMock('@/lib/admin-api', () => {
      loaded.add('@/lib/admin-api');
      return {};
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

  return { loaded, toolNames };
}

// The write tool names, read in a registry of their own so this load doesn't
// share module instances with the routes loaded above.
let writeToolNames: string[] = [];
jest.isolateModules(() => {
  jest.doMock('@/lib/admin/services', () => ({}));
  jest.doMock('@/lib/admin-api', () => ({}));
  const { writeTools } = jest.requireActual('@/lib/mcp/write-tools') as typeof import('@/lib/mcp/write-tools');
  writeToolNames = writeTools.map((tool) => tool.name);
});

describe('MCP routes', () => {
  it('the public server lists only read tools and never loads write-capable code', () => {
    const { loaded, toolNames } = loadRoute('../route');

    for (const moduleName of PRIVILEGED_MODULES) {
      expect(loaded.has(moduleName)).toBe(false);
    }
    expect(toolNames.length).toBeGreaterThan(0);
    for (const name of toolNames) {
      expect(name).toMatch(/^(get|list|search)_/);
      expect(writeToolNames).not.toContain(name);
    }
  });

  it('the admin server lists the read tools and every write tool', () => {
    const publicTools = loadRoute('../route').toolNames;
    const { loaded, toolNames } = loadRoute('../admin/route');

    expect(loaded.has('@/lib/mcp/write-tools')).toBe(true);
    expect(loaded.has('@/lib/admin/services')).toBe(true);
    expect(toolNames).toEqual(expect.arrayContaining([...publicTools, ...writeToolNames]));
    expect(toolNames).toHaveLength(publicTools.length + writeToolNames.length);
  });
});
