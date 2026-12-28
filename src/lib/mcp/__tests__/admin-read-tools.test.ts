/**
 * @jest-environment node
 */
jest.mock('@/lib/admin/services', () => ({ findAllStadiums: jest.fn() }));
// admin-read-tools reuses helpers from read-tools, which imports the whole
// data layer; stub it so nothing reaches Supabase.
jest.mock('@/lib/data/matches', () => ({}));
jest.mock('@/lib/data/players', () => ({}));
jest.mock('@/lib/data/seasons', () => ({}));
jest.mock('@/lib/data/teams', () => ({}));
jest.mock('@/lib/data/stadiums', () => ({}));
jest.mock('@/lib/data/media', () => ({}));
jest.mock('@/lib/data/news', () => ({}));

import { findAllStadiums } from '@/lib/admin/services';
import { callReadTool, readTools } from '../read-tools';
import { adminReadTools, registerAdminReadTools } from '../admin-read-tools';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ToolOutput = any;

const search = adminReadTools.find((tool) => tool.name === 'search_all_stadiums')!;

async function call(args: unknown): Promise<ToolOutput> {
  const result = await callReadTool(search, args);
  if ('isError' in result && result.isError) throw new Error(result.content[0].text);
  return JSON.parse(result.content[0].text);
}

const grounds = [
  {
    id: 'a',
    name: 'Brisbane Road',
    slug: 'brisbane-road',
    city: 'Leyton',
    country: 'England',
    spurs_women: true,
    other_names: ['Breyer Group Stadium'],
    name_history: [
      { name_id: 'n1', name: 'Breyer Group Stadium', valid_from: '2015-08-01', valid_to: null, is_primary: true },
      { name_id: 'n2', name: 'Brisbane Road', valid_from: '1937-01-01', valid_to: '2015-07-31', is_primary: false },
    ],
  },
  {
    id: 'b',
    name: 'The Hive Stadium',
    slug: 'the-hive-stadium',
    city: 'Edgware',
    country: 'England',
    spurs_women: false,
    other_names: [],
    name_history: [],
  },
  {
    id: 'c',
    name: 'Adams Park',
    slug: 'adams-park',
    city: 'High Wycombe',
    country: 'England',
    spurs_women: false,
    other_names: [],
    name_history: [],
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (findAllStadiums as jest.Mock).mockResolvedValue(grounds);
});

describe('search_all_stadiums (WEB-370)', () => {
  it('returns name history with the ids update_stadium_name takes', async () => {
    const [brisbane] = (await call({ query: 'leyton' })).items;

    expect(brisbane.name_history.map((n: { name_id: string }) => n.name_id)).toEqual(['n1', 'n2']);
  });

  it('finds Groundhopper-only grounds, with their ids and spurs_women flag', async () => {
    const output = await call({ query: 'hive' });

    expect(output.items).toEqual([grounds[1]]);
    expect(output.items[0].spurs_women).toBe(false);
  });

  it('matches other names and cities, ignoring case', async () => {
    expect((await call({ query: 'BREYER' })).items.map((g: { id: string }) => g.id)).toEqual(['a']);
    expect((await call({ query: 'wycombe' })).items.map((g: { id: string }) => g.id)).toEqual(['c']);
  });

  it('pages its results', async () => {
    // "Stadium" is in The Hive's name and in Brisbane Road's sponsor name.
    expect(await call({ query: 'stadium', limit: 1 })).toEqual({
      total: 2,
      offset: 0,
      limit: 1,
      has_more: true,
      items: [grounds[0]],
    });
    expect((await call({ query: 'stadium', limit: 1, offset: 1 })).items).toEqual([grounds[1]]);
  });

  it('rejects a too-short query without reading', async () => {
    const result: ToolOutput = await callReadTool(search, { query: 'a' });

    expect(result.isError).toBe(true);
    expect(findAllStadiums).not.toHaveBeenCalled();
  });

  it('is not one of the public read tools', () => {
    expect(readTools.map((tool) => tool.name)).not.toContain('search_all_stadiums');
  });

  it('registers every tool as read-only', () => {
    const registerTool = jest.fn();
    registerAdminReadTools({ registerTool } as never);

    expect(registerTool).toHaveBeenCalledTimes(adminReadTools.length);
    for (const [name, config] of registerTool.mock.calls) {
      expect(name).toMatch(/^(get|list|search)_/);
      expect(config.annotations.readOnlyHint).toBe(true);
    }
  });
});
