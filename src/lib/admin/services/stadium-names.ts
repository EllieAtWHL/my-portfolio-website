import { z } from 'zod';
import { supabaseAdmin } from '@/lib/admin-api';
import { invalidateStadiumNamesCache } from '@/lib/data/cache-invalidation';
import { createCrudService, type CheckContext, type Row } from './crud';
import { AdminServiceError, fromDatabaseError } from './errors';
import { blankable, isoDate, requiredText, uuid } from './schema-helpers';

export const stadiumNameFields = z.object({
  stadium_id: uuid,
  name: requiredText(200),
  valid_from: isoDate,
  valid_to: blankable(isoDate).optional(),
  is_primary: z.boolean({ error: 'must be true or false' }).optional(),
});

interface NamePeriod {
  id: string;
  name: string;
  valid_from: string | null;
  valid_to: string | null;
}

async function checkStadiumName(row: Row, context: CheckContext): Promise<string[]> {
  if (typeof row.valid_to === 'string' && typeof row.valid_from === 'string' && row.valid_to < row.valid_from) {
    throw new AdminServiceError("Valid To can't be before Valid From.");
  }

  // matches_with_stadium joins every name whose dates cover the match date
  // (both ends inclusive), so two overlapping names for one ground would show
  // each match there twice (WEB-370). A name with no valid_from never matches,
  // and an update that leaves the dates and ground alone (a spelling fix) is
  // let through even if older rows already overlap.
  if (row.valid_from == null) return [];
  const existing = context.existing;
  if (
    existing &&
    ['stadium_id', 'valid_from', 'valid_to'].every((column) => (existing[column] ?? null) === (row[column] ?? null))
  ) {
    return [];
  }
  const { data, error } = await supabaseAdmin
    .from('stadium_names')
    .select('id, name, valid_from, valid_to')
    .eq('stadium_id', row.stadium_id as string);
  if (error) throw fromDatabaseError(error);
  const from = row.valid_from as string;
  const to = (row.valid_to as string | null | undefined) ?? null;
  // A row with no valid_from never matches in the view, so it can't overlap.
  const overlapping = ((data ?? []) as NamePeriod[]).find(
    (other) =>
      other.id !== context.id &&
      other.valid_from !== null &&
      (to === null || other.valid_from <= to) &&
      (other.valid_to === null || from <= other.valid_to)
  );
  if (overlapping) {
    throw new AdminServiceError(
      `Its dates overlap "${overlapping.name}" (from ${overlapping.valid_from}` +
        `${overlapping.valid_to ? ` to ${overlapping.valid_to}` : ', still in use'}), which would show matches ` +
        "there twice. End the other name the day before this one's Valid From first."
    );
  }
  return [];
}

const stadiumNameService = createCrudService({
  table: 'stadium_names',
  label: 'Stadium name',
  idSchema: uuid,
  fields: stadiumNameFields,
  check: checkStadiumName,
  invalidate: invalidateStadiumNamesCache,
});

export const createStadiumName = stadiumNameService.create;
export const updateStadiumName = stadiumNameService.update;
export const deleteStadiumName = stadiumNameService.remove;
