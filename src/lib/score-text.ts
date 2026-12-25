import { getLocale, translate, type Locale } from '@/i18n';

/** Legal balls as overs, e.g. 27 → "4.3". */
export const oversText = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

/** A count with its unit, e.g. "1 run" or "12 balls". */
export function countLabel(count: number, unit: 'run' | 'ball' | 'over', locale: Locale = getLocale()): string {
  const key = unit === 'run'
    ? (count === 1 ? 'match.runOne' : 'match.runMany')
    : unit === 'over' ? (count === 1 ? 'friendly.form.overOne' : 'friendly.form.overMany')
    : (count === 1 ? 'match.ballOne' : 'match.ballMany');
  return translate(locale, key, { count });
}
