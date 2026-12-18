import { draftSchema, emptyDraft, formatDate, groupSummary, validateDraft } from '../draft';

const valid = { ...emptyDraft, name: 'City Cup', city: 'Chattogram', venue: 'Main Ground', startDate: '2030-11-03', endDate: '2030-11-05' };

describe('tournament form validation', () => {
  it('rejects whitespace and dates before today', () => {
    expect(validateDraft({ ...valid, name: '  ', startDate: '2030-11-01' }, '2030-11-02')).toEqual({
      name: expect.any(String), startDate: expect.any(String),
    });
  });
  it('rejects impossible dates and accepts a one-day tournament', () => {
    expect(validateDraft({ ...valid, startDate: '2030-02-30' }, '2030-02-01').startDate).toBeTruthy();
    expect(validateDraft({ ...valid, endDate: valid.startDate }, '2030-11-03')).toEqual({});
    expect(formatDate('not a date')).toBe('Choose a date');
  });
  it('requires an end date on or after the start', () => {
    expect(validateDraft({ ...valid, endDate: '' }, '2030-11-02').endDate).toBeTruthy();
    expect(validateDraft({ ...valid, endDate: '2030-11-02' }, '2030-11-02').endDate).toBe('End date must be on or after the start date.');
  });
  it('plans 6 to 48 teams and turns older knockout or small drafts into a round robin of 6', () => {
    expect(draftSchema.parse({ ...valid, teams: 48 }).teams).toBe(48);
    for (const teams of [49, 12.5]) expect(draftSchema.safeParse({ ...valid, teams }).success).toBe(false);
    expect(draftSchema.parse({ ...valid, competition: 'knockout', teams: 4 })).toMatchObject({ competition: 'league', teams: 6, groups: 1 });
  });
  it('says how the teams split and how many matches that makes', () => {
    expect(groupSummary(8, 1)).toBe('Every team plays every other team: 28 matches.');
    expect(groupSummary(8, 2)).toBe('2 groups of 4: 12 group matches.');
    expect(groupSummary(7, 2)).toBe('2 groups of 3 or 4: 9 group matches.');
  });
  it('restores older drafts with empty cover and end date fields', () => {
    const { coverUri, endDate, profileUri, ...legacy } = emptyDraft;
    expect(draftSchema.parse(legacy)).toEqual({ ...legacy, coverUri, endDate, profileUri });
  });

  it('allows 4 to 50 overs and refuses anything else', () => {
    expect(draftSchema.parse({ ...valid, overs: 4 }).overs).toBe(4);
    expect(draftSchema.parse({ ...valid, overs: 50 }).overs).toBe(50);
    for (const overs of [3, 51, 12.5]) expect(draftSchema.safeParse({ ...valid, overs }).success).toBe(false);
  });

  it('upgrades a draft saved with the old T10 / T20 / ODI format', () => {
    const { overs, ...rest } = valid;
    expect(overs).toBe(20);
    expect(draftSchema.parse({ ...rest, matchFormat: 'T10' }).overs).toBe(10);
    expect(draftSchema.parse({ ...rest, matchFormat: 'ODI' }).overs).toBe(50);
    expect(draftSchema.parse({ ...rest, matchFormat: 'T5' }).overs).toBe(20);
    expect(draftSchema.parse({ ...rest, matchFormat: 'ODI' })).not.toHaveProperty('matchFormat');
  });
});
