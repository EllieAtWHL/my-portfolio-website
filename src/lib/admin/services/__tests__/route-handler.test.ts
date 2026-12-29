/**
 * @jest-environment node
 */
import type { NextRequest } from 'next/server';
import { adminWriteRoute, parseIdFilters } from '../route-handler';
import { AdminServiceError } from '../errors';

jest.mock('@/lib/admin-api', () => ({
  handleApiSuccess: (data: unknown, message: string) => ({ data, message, success: true }),
  handleApiError: (error: unknown) => ({ error: (error as Error).message, code: 'UNKNOWN_ERROR' }),
}));

const request = (body: string) =>
  new Request('http://localhost/spurs-women/api/admin/matches', { method: 'POST', body }) as unknown as NextRequest;

describe('adminWriteRoute', () => {
  it('passes the parsed body to the service and returns its data and warnings', async () => {
    const service = jest.fn().mockResolvedValue({ data: [{ id: 1 }], warnings: ['careful'] });
    const response = await adminWriteRoute(service, 'Saved')(request('{"a":1}'));

    expect(service).toHaveBeenCalledWith({ a: 1 });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: [{ id: 1 }],
      message: 'Saved',
      success: true,
      warnings: ['careful'],
    });
  });

  it('answers a non-JSON body with a 400, without calling the service', async () => {
    const service = jest.fn();
    const response = await adminWriteRoute(service, 'Saved')(request('not json'));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Request body must be JSON', code: 'VALIDATION_ERROR' });
    expect(service).not.toHaveBeenCalled();
  });

  it.each([
    [400, 'VALIDATION_ERROR'],
    [404, 'NOT_FOUND'],
  ] as const)('passes an AdminServiceError through with status %i', async (status, code) => {
    const service = jest.fn().mockRejectedValue(new AdminServiceError('nope', status));
    const response = await adminWriteRoute(service, 'Saved')(request('{}'));

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: 'nope', code });
  });

  it('answers anything unexpected with a 500', async () => {
    const service = jest.fn().mockRejectedValue(new Error('boom'));
    const response = await adminWriteRoute(service, 'Saved')(request('{}'));

    expect(response.status).toBe(500);
  });
});

describe('parseIdFilters (WEB-380)', () => {
  const PLAYER = '0b6a3b9e-6f1c-4c55-9d43-2f1f3c1f8a01';
  const MATCH = '7d2f8c4a-1e3b-4a6d-8b9c-0e5f4a3b2c1d';
  const get = (query: string) => new Request(`http://localhost/spurs-women/api/admin/player-stats${query}`);

  it('returns no filters without a filter parameter, so the GET returns the whole table', () => {
    expect(parseIdFilters(get(''), ['player_id', 'match_id'])).toEqual({ filters: {} });
  });

  it('ignores parameters the route does not filter on', () => {
    expect(parseIdFilters(get(`?stadium_id=${PLAYER}&page=2`), ['player_id'])).toEqual({ filters: {} });
  });

  it('returns each given id as a column filter', () => {
    expect(parseIdFilters(get(`?player_id=${PLAYER}`), ['player_id', 'match_id'])).toEqual({
      filters: { player_id: PLAYER },
    });
    expect(parseIdFilters(get(`?player_id=${PLAYER}&match_id=${MATCH}`), ['player_id', 'match_id'])).toEqual({
      filters: { player_id: PLAYER, match_id: MATCH },
    });
  });

  it.each([
    ['a malformed id', '?player_id=not-a-uuid'],
    ['a blank id', '?player_id='],
    ['an integer id', '?player_id=12'],
    ['a repeated id', `?player_id=${PLAYER}&player_id=${MATCH}`],
    ['an injected filter', `?player_id=${PLAYER},id.neq.0`],
  ])('answers %s with a 400 rather than falling back to the whole table', async (_label, query) => {
    const { filters, errorResponse } = parseIdFilters(get(query), ['player_id', 'match_id']);

    expect(filters).toBeUndefined();
    expect(errorResponse?.status).toBe(400);
    expect(await errorResponse?.json()).toEqual({
      error: 'player_id must be a single valid id',
      code: 'VALIDATION_ERROR',
    });
  });
});
