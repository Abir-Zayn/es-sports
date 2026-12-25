import { addDays, parseISO } from 'date-fns';

import { formatDate } from '@/i18n';

import type { Hall, HallKind } from './types';

/** "December, 2026", "Sep – Dec, 2026" or "2026". */
export function periodName(kind: HallKind, { startsOn, endsOn }: Hall): string {
  if (kind === 'month') return formatDate(startsOn, 'MMMM, yyyy');
  if (kind === 'year') return formatDate(startsOn, 'yyyy');
  return `${formatDate(startsOn, 'MMM')} – ${formatDate(endsOn, 'MMM, yyyy')}`;
}

/** The first day of voting, the day after the period: "1 January". */
export const voteOpens = ({ endsOn }: Hall) => formatDate(addDays(parseISO(endsOn), 1), 'd MMMM');
