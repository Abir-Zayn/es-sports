import { initialSetup } from '@/features/scoring/__fixtures__/test-setup';
import { dismissalText } from '@/features/match/utils/scorecard-rows';
import { createInnings } from '../create-innings';
import { applyDelivery, sixIsOut } from '../score-delivery';

const sixOut = { kind: 'wicket', runs: 0, dismissal: 'Six out', outId: 'KK-0', nextBatterId: 'KK-2' } as const;

describe('short pitch', () => {
  const score = createInnings({ ...initialSetup, shortPitch: true });

  it('records a six as the batter out and the bowler\'s wicket, with no runs', () => {
    const next = applyDelivery(score, sixOut, 'six');
    expect(next.wickets).toBe(1);
    expect(next.runs).toBe(0);
    expect(next.batters['KK-0'].out).toBe(true);
    expect(next.batters['KK-0'].sixes).toBe(0);
    expect(next.bowlers[score.bowlerId].wickets).toBe(1);
    expect(next.strikerId).toBe('KK-2');
  });

  it('refuses six runs off the bat', () => {
    expect(() => applyDelivery(score, { kind: 'runs', runs: 6 }, 'six')).toThrow();
  });

  it('lets a free hit six count as six runs, and refuses six out then', () => {
    const freeHit = { ...score, freeHit: true };
    expect(sixIsOut(freeHit)).toBe(false);
    expect(applyDelivery(freeHit, { kind: 'runs', runs: 6 }, 'six').runs).toBe(6);
    expect(() => applyDelivery(freeHit, sixOut, 'six')).toThrow();
  });

  it('is off by default: six is six runs and six out is refused', () => {
    const normal = createInnings(initialSetup);
    expect(applyDelivery(normal, { kind: 'runs', runs: 6 }, 'six').runs).toBe(6);
    expect(() => applyDelivery(normal, sixOut, 'six')).toThrow();
  });

  it('writes the dismissal on the scorecard', () => {
    expect(dismissalText('Six out', 'Rakib', null, 'en')).toBe('six out b Rakib');
  });
});
