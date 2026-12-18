import { auditRows, inningsPairs } from '../result/summary-data';
import type { AuditEvent } from '../session-reducer';
import type { Delivery } from '../types';

const ball = (id: string, total: number): AuditEvent => ({
  id, type: 'delivery', deliveryId: id, innings: 1, nonStrikerId: 'a2',
  delivery: { kind: 'runs', runs: total, total, legal: true, batterId: 'a1', bowlerId: 'b1' } as Delivery,
});

describe('summary data', () => {
  it('turns the scorer log into ball rows, an undo dropping the ball it undid and all after it', () => {
    const rows = auditRows([
      { id: 's', type: 'start', innings: 1, strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'b1' },
      ball('d1', 4), ball('d2', 6), { id: 'w', type: 'swap', innings: 1 },
      { id: 'u', type: 'undo', deliveryId: 'd2' }, ball('d3', 1),
    ]);
    expect(rows.map((r) => [r.id, r.total_runs, r.seq])).toEqual([['s', null, 0], ['d1', 4, 1], ['d3', 1, 2]]);
  });

  it('pairs innings in twos', () => {
    expect(inningsPairs([1, 2, 3])).toEqual([[1, 2], [3]]);
    expect(inningsPairs([])).toEqual([]);
  });
});
