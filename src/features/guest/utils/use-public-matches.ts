import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { toLiveMatch } from '@/features/home/data/home-repository';
import { matchRowToFixture } from '@/features/matches/matches-repository';
import { translate, useLocale, type Locale } from '@/i18n';
import type { Fixture, LiveMatch } from '@/types/cricket';

import { fetchPublicMatches, type PublicMatchRow } from '../server/public-matches';
import type { PublicList } from '../types';

/** Realtime needs an account, so a live score is read again this often while the screen is in front. */
const LIVE_REFRESH_MS = 10_000;

const toLive = (row: PublicMatchRow, locale: Locale): LiveMatch =>
  toLiveMatch({ ...row, title: null, tournaments: row.tournament_name ? { name: row.tournament_name } : null }, locale);

const toFixture = (row: PublicMatchRow, locale: Locale): Fixture =>
  matchRowToFixture({ ...row, title: row.tournament_name ?? translate(locale, 'home.repo.friendlyMatch') }, locale);

/** One list for the guest screen. `active` is false while another screen covers it, which stops the refreshing. */
export function usePublicMatches(list: PublicList, active: boolean) {
  const locale = useLocale();
  const live = list === 'live';
  return useQuery({
    queryKey: ['guest-matches', list] as const,
    queryFn: ({ signal }) => fetchPublicMatches(list, signal),
    select: useCallback((rows: PublicMatchRow[]) => ({
      live: live ? rows.map((row) => toLive(row, locale)) : [],
      fixtures: live ? [] : rows.map((row) => toFixture(row, locale)),
    }), [live, locale]),
    refetchInterval: live && active ? LIVE_REFRESH_MS : false,
  });
}
