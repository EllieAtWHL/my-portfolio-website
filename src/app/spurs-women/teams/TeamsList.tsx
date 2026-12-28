'use client';

import { useSearchParams } from 'next/navigation';
import type { TeamWithMatchCount } from '@/lib/data';
import TeamsListView from './TeamsListView';

export const SHOW_ALL_PARAM = 'show';
export const SHOW_ALL_VALUE = 'all';

// The switch's state lives in the URL (?show=all), so the view can be shared
// and survives a reload. It's read on the client rather than from the page's
// searchParams prop so the page stays prerendered (WEB-383).
export default function TeamsList({ teams }: { teams: TeamWithMatchCount[] }) {
  const showAll = useSearchParams().get(SHOW_ALL_PARAM) === SHOW_ALL_VALUE;

  const setShowAll = (next: boolean) => {
    const params = new URLSearchParams(window.location.search);
    if (next) {
      params.set(SHOW_ALL_PARAM, SHOW_ALL_VALUE);
    } else {
      params.delete(SHOW_ALL_PARAM);
    }
    const query = params.toString();
    // The History API, not router.replace: every team is already on the page,
    // so there's nothing to fetch. Next.js still updates useSearchParams.
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  };

  return <TeamsListView teams={teams} showAll={showAll} onShowAllChange={setShowAll} />;
}
