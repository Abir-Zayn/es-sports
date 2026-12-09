import { t } from '@/i18n';

const CONFLICT_CODE = 'ESC01';
const FORFEITED_CODE = 'FRF01';
// Event id stored under another match, void target not in this match, malformed row or missing operation id,
// not allowed to score, match forfeited. Repeating cannot fix any of them.
const FINAL_CODES = new Set(['23505', 'P0002', '22023', '22P02', '42501', FORFEITED_CODE]);

/** The match's score head is not the one this phone expected, so another device wrote to it first (ESC01). */
export class ScoringConflictError extends Error {
  constructor() {
    super(t('scoring.errors.conflict'));
  }
}

/** Nobody scored the match for 5 hours, so it was forfeited and no write on it will ever be taken (FRF01). */
export class MatchForfeitedError extends Error {
  readonly code = FORFEITED_CODE;
  constructor() {
    super(t('scoring.errors.forfeited'));
  }
}

export function errorCode(error: unknown): string | null {
  return typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : null;
}

export const isFinalCode = (error: unknown): boolean => FINAL_CODES.has(errorCode(error) ?? '');

/** The error a scoring function raised, with the server's refusals turned into the errors the app reacts to. */
export const scoringError = (error: unknown): unknown => {
  const code = errorCode(error);
  if (code === CONFLICT_CODE) return new ScoringConflictError();
  if (code === FORFEITED_CODE) return new MatchForfeitedError();
  return error;
};
