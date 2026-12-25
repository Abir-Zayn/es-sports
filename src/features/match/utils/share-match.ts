import { ToastAndroid } from 'react-native';

import { formatDate, getLocale, t, translate, type Locale } from '@/i18n';
import { isUuid } from '@/features/scoring/data/uuid';
import { openLink, shareText, WEB_ORIGIN } from '@/lib/share';
import type { Fixture } from '@/types/cricket';

import { countLabel, type LiveMatchViewData } from './live-view';

type ShareableView = Pick<LiveMatchViewData, 'header' | 'sides' | 'summary' | 'requiredRunRate' | 'startsAt' | 'outcome'>;

const DATE_PATTERN = 'EEE, d MMM yyyy';

/** Ends with a link to the match, or to the website for a match that is not saved on the server yet. */
const withLink = (text: string, matchId: string | null, locale: Locale) => `${text}\n\n${matchId && isUuid(matchId)
  ? translate(locale, 'match.share.openMatch', { link: openLink(`match/${matchId}`) })
  : translate(locale, 'match.share.footer', { link: WEB_ORIGIN })}`;

/** "A is facing B on Fri, 1 Jan 2027 at 4:00 PM", leaving out whatever is not decided yet. */
function upcomingText(teams: { teamA: string; teamB: string }, date: string, time: string, locale: Locale): string {
  if (!date) return translate(locale, 'match.share.upcomingNoDate', teams);
  if (!time) return translate(locale, 'match.share.upcomingNoTime', { ...teams, date });
  return translate(locale, 'match.share.upcoming', { ...teams, date, time });
}

/** "A won against B by 12 runs" or "A lost to B by 3 wickets", always told from the first team's side. */
function resultText({ outcome, summary }: ShareableView, teams: { teamA: string; teamB: string }, locale: Locale): string {
  // A tie, a draw and a forfeited match have no winner or margin to name.
  if (!outcome || outcome.winner === null || outcome.margin === null) return translate(locale, 'match.share.ended', { ...teams, result: summary });
  const { type, margin } = outcome;
  const marginText = type === 'wickets'
    ? translate(locale, margin === 1 ? 'scoring.result.wicketOne' : 'scoring.result.wicketMany', { count: margin })
    : type === 'innings'
      ? translate(locale, 'match.share.inningsMargin', { runsText: countLabel(margin, 'run', locale) })
      : countLabel(margin, 'run', locale);
  return translate(locale, outcome.winner === 0 ? 'match.share.won' : 'match.share.lost', { ...teams, margin: marginText });
}

/** What a shared match says: who faces whom and when, the score right now, or how it ended. */
export function matchShareMessage(matchId: string, view: ShareableView, locale: Locale = getLocale()): string {
  const teams = { teamA: view.sides[0].team.name, teamB: view.sides[1].team.name };
  if (view.header.status === 'scheduled') {
    const at = (pattern: string) => (view.startsAt ? formatDate(view.startsAt, pattern, locale) : '');
    return withLink(upcomingText(teams, at(DATE_PATTERN), at('h:mm a'), locale), matchId, locale);
  }
  if (view.header.status !== 'live') return withLink(resultText(view, teams, locale), matchId, locale);
  const scores = view.sides.map((side) => `${side.team.name}: ${side.score}${side.overs ? ` (${side.overs})` : ''}`);
  // Outside a chase the summary is the toss, which says nothing about the score.
  const chase = view.requiredRunRate !== null ? [view.summary] : [];
  return withLink([translate(locale, 'match.share.live', teams), ...scores, ...chase].join('\n'), matchId, locale);
}

/** The same message for a scheduled fixture, which has no match page until the match is started. */
export function fixtureShareMessage(fixture: Fixture, locale: Locale = getLocale()): string {
  const teams = { teamA: fixture.sides[0].team.name, teamB: fixture.sides[1].team.name };
  return withLink(upcomingText(teams, formatDate(fixture.date, DATE_PATTERN, locale), fixture.time ?? '', locale), null, locale);
}

let sharing = false;

/** Opens the system share sheet once, however fast the button is tapped. */
async function openShare(message: string): Promise<void> {
  if (sharing) return;
  sharing = true;
  try {
    if (!(await shareText(message))) ToastAndroid.show(t('match.share.failed'), ToastAndroid.SHORT);
  } finally {
    sharing = false;
  }
}

export const shareMatch = (matchId: string, view: ShareableView) => openShare(matchShareMessage(matchId, view));
export const shareFixture = (fixture: Fixture) => openShare(fixtureShareMessage(fixture));
