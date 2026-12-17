import { countLabel } from '@/features/match/utils/live-view';
import { translate, type Locale } from '@/i18n';

import { battingLead } from '../engine/match-outcome';
import type { ScoreState } from '../types';

export const daysLabel = (count: number, locale: Locale) =>
  translate(locale, count === 1 ? 'testMatch.dayOne' : 'testMatch.dayMany', { count });

/** Where a Test stands over all its innings: "Kings lead by 45 runs", or "1st innings" before both sides have batted. */
export function standingText(score: ScoreState, locale: Locale): string {
  if (score.innings === 1) return translate(locale, 'scoring.pad.innings1');
  const lead = battingLead(score);
  if (lead === 0) return translate(locale, 'testMatch.level');
  return translate(locale, 'testMatch.leadBy', {
    team: score.teams[lead > 0 ? score.battingTeam : score.bowlingTeam].name, runsText: countLabel(Math.abs(lead), 'run', locale),
  });
}
