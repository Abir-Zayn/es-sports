import { drawSchedule } from '../round-draw';
import { tournamentDays } from '../slots';
import type { RoundPlan, ScheduleTeam } from '../types';

const teams: ScheduleTeam[] = Array.from({ length: 15 }, (_, i) => ({ id: `t${i}`, name: `T${i}`, short: `T${i}` }));
// 5 groups of 3 teams: 3 matches each, 15 in all.
const groupIds = Array.from({ length: 5 }, (_, g) => teams.slice(g * 3, g * 3 + 3).map((t) => t.id));
const plan: RoundPlan = { round: 0, kind: 'groups', groupIds, slots: [] };
const settings = { perDay: 1, firstStartMin: 9 * 60 };
const draw = (from: string, to: string) => drawSchedule(plan, teams, 'league', [], tournamentDays(from, to), settings, 10);

it('spreads every group match over the tournament days, ignoring the matches-per-day setting', () => {
  const drawn = draw('2026-11-20', '2026-11-23');
  expect(drawn.problem).toBeNull();
  expect(drawn.matches).toHaveLength(15);
  expect(drawn).toMatchObject({ perDay: 4 });
  expect(new Set(drawn.matches?.map((m) => m.date)).size).toBe(4);
});

it('says how many matches at the same time would make the group matches fit', () => {
  expect(draw('2026-11-20', '2026-11-21').problem).toMatch(/to 2, or pick more days/);
});

it('fits 10 groups of 3 teams into 4 days once matches may be played at the same time', () => {
  const many: ScheduleTeam[] = Array.from({ length: 30 }, (_, i) => ({ id: `u${i}`, name: `U${i}`, short: `U${i}` }));
  const ids = Array.from({ length: 10 }, (_, g) => many.slice(g * 3, g * 3 + 3).map((t) => t.id));
  const p: RoundPlan = { round: 0, kind: 'groups', groupIds: ids, slots: [] };
  const days = tournamentDays('2026-11-20', '2026-11-23');
  expect(drawSchedule(p, many, 'league', [], days, settings, 10).problem).toMatch(/to 2/);
  const drawn = drawSchedule(p, many, 'league', [], days, { ...settings, grounds: 2 }, 10);
  expect(drawn.matches).toHaveLength(30);
  for (const day of days) {
    const sameTime = new Map<number, string[]>();
    for (const m of drawn.matches?.filter((x) => x.date === day) ?? []) {
      const ids2 = [m.home, m.away].flatMap((side) => (side.kind === 'team' ? [side.team.id] : []));
      sameTime.set(m.startMin, [...(sameTime.get(m.startMin) ?? []), ...ids2]);
    }
    for (const teamIds of sameTime.values()) expect(new Set(teamIds).size).toBe(teamIds.length);
    expect(Math.max(0, ...[...sameTime.values()].map((t) => t.length / 2))).toBeLessThanOrEqual(2);
  }
});

it('keeps every group match inside the days the owner picked and leaves the rest free', () => {
  const days = tournamentDays('2026-11-20', '2026-11-25');
  const drawn = drawSchedule(plan, teams, 'league', [], days, settings, 10, undefined, 4);
  expect(new Set(drawn.matches?.map((m) => m.date))).toEqual(new Set(days.slice(0, 4)));
  expect(drawSchedule(plan, teams, 'league', [], days, settings, 10, undefined, 2).problem).toMatch(/pick more days/);
});
