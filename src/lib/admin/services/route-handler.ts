import { NextResponse, type NextRequest } from 'next/server';
import { handleApiError, handleApiSuccess } from '@/lib/admin-api';
import type { ServiceResult } from './crud';
import { AdminServiceError } from './errors';
import { uuid } from './schema-helpers';

type AdminWriteService = (input: unknown) => Promise<ServiceResult>;

/**
 * Wraps an admin write service as a route handler, so every /spurs-women/api/admin/*
 * POST/PUT/DELETE answers the same way:
 *
 * - 200 `{ data, message, success, warnings }` on success
 * - 400 `{ error, code: 'VALIDATION_ERROR' }` for invalid input (nothing written)
 * - 404 `{ error, code: 'NOT_FOUND' }` when the row doesn't exist
 * - 500 for anything unexpected
 *
 * Auth, the CSRF Origin check and rate limiting happen before this, in
 * src/lib/supabase/middleware.ts.
 */
export function adminWriteRoute(service: AdminWriteService, successMessage: string) {
  return async function handler(request: NextRequest) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Request body must be JSON', code: 'VALIDATION_ERROR' }, { status: 400 });
    }

    try {
      const { data, warnings } = await service(body);
      return NextResponse.json({ ...handleApiSuccess(data, successMessage), warnings });
    } catch (error) {
      if (error instanceof AdminServiceError) {
        return NextResponse.json(
          { error: error.message, code: error.status === 404 ? 'NOT_FOUND' : 'VALIDATION_ERROR' },
          { status: error.status }
        );
      }
      return NextResponse.json(handleApiError(error, 'Internal server error'), { status: 500 });
    }
  };
}

/**
 * Reads the optional id filters an admin GET accepts, e.g.
 * `GET /spurs-women/api/admin/player-stats?player_id=<uuid>`, so opening a record fetches
 * only its related rows rather than the whole table (WEB-380). `columns` are
 * the uuid columns the route may be filtered on; each is also the query
 * parameter's name. The filters come back as `{ column: id }` for the
 * select's `.match(...)`, which is empty (no filter, the whole table, as
 * before) when no filter parameter is given. Other parameters are ignored. A
 * blank, malformed or repeated id is a 400, so a bad filter can never fall
 * back to returning everything.
 */
export function parseIdFilters(
  request: Request,
  columns: readonly string[]
):
  | { filters: Record<string, string>; errorResponse?: undefined }
  | { filters?: undefined; errorResponse: NextResponse } {
  const params = new URL(request.url).searchParams;
  const filters: Record<string, string> = {};
  for (const column of columns) {
    const values = params.getAll(column);
    if (values.length === 0) continue;
    if (values.length > 1 || !uuid.safeParse(values[0]).success) {
      return {
        errorResponse: NextResponse.json(
          { error: `${column} must be a single valid id`, code: 'VALIDATION_ERROR' },
          { status: 400 }
        ),
      };
    }
    filters[column] = values[0];
  }
  return { filters };
}
