import { emptyDraft, fitTeams, teamPresets, teamRange, validateDraft } from '../create/draft';
import { groupRoundRobin } from '../schedule-builder/generate';
import { groupName, splitIntoGroups } from '../teams/group-teams';

describe('team counts for a number of groups', () => {
  it('allows any team count from max(6, 2 * groups) to 48 in steps of 1', () => {
    expect(teamRange(1)).toEqual({ min: 6, max: 48, step: 1 });
    expect(teamRange(2)).toEqual({ min: 6, max: 48, step: 1 });
    expect(teamRange(3)).toEqual({ min: 6, max: 48, step: 1 });
    expect(teamRange(5)).toEqual({ min: 10, max: 48, step: 1 });
    expect(teamRange(8)).toEqual({ min: 16, max: 48, step: 1 });
  });

  it('clamps to the allowed range without forcing multiples', () => {
    expect(fitTeams(21, 2)).toBe(21);
    expect(fitTeams(7, 2)).toBe(7);
    expect(fitTeams(8, 3)).toBe(8);
    expect(fitTeams(48, 7)).toBe(48);
    expect(fitTeams(8, 6)).toBe(12);
  });

  it('offers only quick picks that fit', () => {
    expect(teamPresets(4)).toEqual([8, 12, 16, 20, 24, 32]);
    for (let g = 1; g <= 8; g++) teamPresets(g).forEach((n) => expect(fitTeams(n, g)).toBe(n));
  });

  it('allows uneven group sizes like 21 teams in 2 groups, and refuses fewer than 2 per group', () => {
    expect(validateDraft({ ...emptyDraft, teams: 21, groups: 2 }).teams).toBeUndefined();
    expect(validateDraft({ ...emptyDraft, teams: 10, groups: 3 }).teams).toBeUndefined();
    expect(validateDraft({ ...emptyDraft, teams: 7, groups: 4 }).teams).toMatch(/at least 2 per group/);
  });
});

describe('groups', () => {
  it('names groups by letter and splits teams once all are drawn', () => {
    expect(groupName(0)).toBe('Group A');
    expect(groupName(7)).toBe('Group H');
    const teams = [{ id: 'a', group: 1 }, { id: 'b', group: 0 }, { id: 'c', group: 1 }, { id: 'd', group: 0 }];
    expect(splitIntoGroups(teams, 2)?.map((g) => g.map((t) => t.id))).toEqual([['b', 'd'], ['a', 'c']]);
    expect(splitIntoGroups([...teams, { id: 'e', group: null }], 2)).toBeNull();
  });

  it('pairs teams only within their group', () => {
    const t = (id: string) => ({ id, name: id, short: id });
    const teams = ['a', 'b', 'c', 'd', 'e', 'f'].map(t);
    const rounds = groupRoundRobin(teams, [['a', 'b', 'c'], ['d', 'e', 'f']]);
    const pairs = rounds.flat().map(([x, y]) => [x.id, y.id].sort().join(''));
    expect(pairs.sort()).toEqual(['ab', 'ac', 'bc', 'de', 'df', 'ef']);
  });

  it('builds separate round robins for uneven groups (e.g. 11 and 10 teams)', () => {
    const groupA = Array.from({ length: 11 }, (_, i) => `a${i + 1}`);
    const groupB = Array.from({ length: 10 }, (_, i) => `b${i + 1}`);
    const teams = [...groupA, ...groupB].map((id) => ({ id, name: id, short: id }));
    const rounds = groupRoundRobin(teams, [groupA, groupB]);
    const matches = rounds.flat();
    // 11 teams -> 55 matches (10 per team), 10 teams -> 45 matches (9 per team).
    expect(matches).toHaveLength(55 + 45);
    const counts = new Map<string, number>();
    for (const [home, away] of matches) {
      expect(home.id[0]).toBe(away.id[0]);
      counts.set(home.id, (counts.get(home.id) ?? 0) + 1);
      counts.set(away.id, (counts.get(away.id) ?? 0) + 1);
    }
    groupA.forEach((id) => expect(counts.get(id)).toBe(10));
    groupB.forEach((id) => expect(counts.get(id)).toBe(9));
  });
});
