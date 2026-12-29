import { useCallback, useState } from 'react';

/**
 * One of an open record's related lists (a match's media, a player's history...)
 * plus the error from its last fetch (WEB-259). Setting the records clears the
 * error, so a later successful reload - after a save from that list's modal,
 * say - replaces the error rather than leaving it over the new records.
 */
export function useRelatedRecords<T>() {
  const [records, setRecordsState] = useState<T[]>([]);
  const [error, setError] = useState<string | null>(null);

  const setRecords = useCallback((next: T[]) => {
    setRecordsState(next);
    setError(null);
  }, []);

  return [records, setRecords, error, setError] as const;
}

/** Shown in a related list whose fetch failed. */
export function relatedRecordsError(entity: 'match' | 'player' | 'stadium'): string {
  return `Couldn't load these records. Open the ${entity} again to retry.`;
}
