import { format, parseISO } from 'date-fns';

import type { Fixture } from '@/types/cricket';

export type MatchSlice = { key: string; heading: string; fixtures: Fixture[] };

/** Where a fixture sits: the month it was played or is played in, and the heading that month gets. */
function monthOf(fixture: Fixture, firstYear: string): { key: string; heading: string } {
  const date = parseISO(fixture.date);
  if (Number.isNaN(date.getTime())) return { key: fixture.date, heading: '' };
  // The year is only worth showing once the list runs into another one.
  return { key: format(date, 'yyyy-MM'), heading: format(date, format(date, 'yyyy') === firstYear ? 'MMMM' : 'MMMM yyyy') };
}

/**
 * Cuts matches into month slices. Finished matches (results and forfeited ones) run newest first; matches still
 * to play keep the order they were fetched in.
 */
export function groupMatchesByMonth(fixtures: Fixture[], newestFirst: boolean): MatchSlice[] {
  const ordered = newestFirst
    ? [...fixtures].sort((a, b) => (b.completedAt ?? b.date).localeCompare(a.completedAt ?? a.date))
    : fixtures;
  const firstYear = ordered.length > 0 && ordered[0].date.length >= 4 ? ordered[0].date.slice(0, 4) : '';
  const slices = new Map<string, MatchSlice>();
  for (const fixture of ordered) {
    const { key, heading } = monthOf(fixture, firstYear);
    const slice = slices.get(key) ?? { key, heading, fixtures: [] };
    slices.set(key, { ...slice, fixtures: [...slice.fixtures, fixture] });
  }
  return [...slices.values()];
}
