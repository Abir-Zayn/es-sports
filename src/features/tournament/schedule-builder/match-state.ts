import type { ScheduledMatch } from './types';

/** A linked match that has ended, so its fixture can no longer change: completed with a result, or forfeited with none. */
export const isOver = (match: ScheduledMatch) =>
  Boolean(match.finished) || match.match?.status === 'completed' || match.match?.status === 'forfeited';

/** The linked match was forfeited, so it has no winner, no loser and no result. */
export const isForfeited = (match: ScheduledMatch) => match.match?.status === 'forfeited';
