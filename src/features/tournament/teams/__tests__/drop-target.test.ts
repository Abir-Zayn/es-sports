import { dropTarget } from '../drop-target';

const groups = [{ x: 0, y: 0, w: 100, h: 100 }, { x: 0, y: 120, w: 100, h: 100 }];
const tiles = new Map([['a', { x: 10, y: 10, w: 40, h: 30 }], ['b', { x: 10, y: 130, w: 40, h: 30 }]]);
const members = [['a'], ['b']];

describe('dropTarget', () => {
  it('swaps when dropped on a team of another group', () => {
    expect(dropTarget(groups, tiles, members, 20, 140, 0)).toEqual({ group: 1, teamId: 'b' });
  });
  it('moves when dropped on empty space of another group', () => {
    expect(dropTarget(groups, tiles, members, 90, 200, 0)).toEqual({ group: 1, teamId: null });
  });
  it('does nothing over the own group or outside every group', () => {
    expect(dropTarget(groups, tiles, members, 20, 20, 0)).toBeNull();
    expect(dropTarget(groups, tiles, members, 20, 110, 0)).toBeNull();
  });
});
