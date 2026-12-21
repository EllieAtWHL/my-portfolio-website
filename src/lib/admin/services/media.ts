import { z } from 'zod';
import { invalidateMediaCache } from '@/lib/data/cache-invalidation';
import { supabaseAdmin } from '@/lib/admin-api';
import { createCrudService, parseInput, type Row } from './crud';
import { AdminServiceError, fromDatabaseError } from './errors';
import { count, optionalText, requiredText, uuid } from './schema-helpers';

export const MEDIA_TYPES = ['article', 'social media', 'photo', 'photo album', 'video-external'] as const;

export const mediaFields = z.object({
  match_id: uuid,
  type: z.enum(MEDIA_TYPES, { error: `must be one of ${MEDIA_TYPES.join(', ')}` }),
  title: optionalText(300).optional(),
  // Not z.url(): a "photo album" url is a gallery folder key
  // (e.g. "2023-24/20231008 WSL Spurs v ..."), not a link.
  url: requiredText(2000),
  caption: optionalText(2000).optional(),
  sort_order: count(10_000).optional(),
});

function checkMedia(row: Row): string[] {
  if (row.type !== 'photo album' && typeof row.url === 'string' && !/^https?:\/\//.test(row.url)) {
    throw new AdminServiceError('url: must be an http(s) link.');
  }
  return [];
}

const mediaService = createCrudService({
  table: 'media',
  label: 'Media',
  idSchema: uuid,
  fields: mediaFields,
  check: checkMedia,
  invalidate: invalidateMediaCache,
});

/**
 * The ids of a match's media rows with this exact url (trimmed), oldest
 * first; empty if it isn't linked yet. Read uncached with the service-role
 * client, so it sees a row saved moments ago. The admin MCP add_media tool
 * uses it to refuse a duplicate link (WEB-324).
 */
export async function findMediaIdsByUrl(input: unknown): Promise<string[]> {
  const { match_id, url } = parseInput(z.object({ match_id: uuid, url: requiredText(2000) }), input);
  const { data, error } = await supabaseAdmin
    .from('media')
    .select('id')
    .eq('match_id', match_id)
    .eq('url', url)
    .order('created_at', { ascending: true });
  if (error) throw fromDatabaseError(error);
  return ((data ?? []) as { id: string }[]).map((row) => row.id);
}

export interface MediaRow {
  id: string;
  match_id: string;
  type: (typeof MEDIA_TYPES)[number];
  url: string;
}

/**
 * One media row's match, type and url, or null if there's no such row. Read
 * uncached with the service-role client. The admin MCP update_media tool uses
 * it to leave photos alone and to refuse a change that would duplicate a link.
 */
export async function findMediaRow(input: unknown): Promise<MediaRow | null> {
  const { id } = parseInput(z.object({ id: uuid }), input);
  const { data, error } = await supabaseAdmin
    .from('media')
    .select('id, match_id, type, url')
    .eq('id', id)
    .maybeSingle();
  if (error) throw fromDatabaseError(error);
  return (data as MediaRow | null) ?? null;
}

export const createMedia = mediaService.create;
export const updateMedia = mediaService.update;
export const deleteMedia = mediaService.remove;
