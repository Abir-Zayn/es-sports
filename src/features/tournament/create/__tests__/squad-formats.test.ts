import { draftSchema, emptyDraft, validateDraft } from '../draft';
import { draftToPayload } from '../../data/tournament-writes';
import { describeRules, squadRulesProblem } from '../squad-formats';

const valid = { ...emptyDraft, name: 'City Cup', city: 'Chattogram', venue: 'Main Ground', startDate: '2030-11-03', endDate: '2030-11-05' };
const today = '2030-11-01';

describe('side formats', () => {
  it('describes the sizes', () => {
    expect(describeRules({ playersPerSide: 8, minSquad: 10, maxSquad: 12 })).toBe('8 a side · squads of 10 to 12');
  });

  it('accepts sizes that fit together and explains those that do not', () => {
    expect(squadRulesProblem({ playersPerSide: 7, minSquad: 9, maxSquad: 11 })).toBeNull();
    expect(squadRulesProblem({ playersPerSide: 5, minSquad: 8, maxSquad: 10 })).toMatch(/6 to 11 players a side/);
    expect(squadRulesProblem({ playersPerSide: 8, minSquad: 7, maxSquad: 10 })).toMatch(/full side/);
    expect(squadRulesProblem({ playersPerSide: 8, minSquad: 10, maxSquad: 9 })).toMatch(/cannot be smaller/);
    expect(squadRulesProblem({ playersPerSide: 11, minSquad: 14, maxSquad: 17 })).toMatch(/limited to 16/);
  });
});

describe('tournament draft squad and registration fields', () => {
  it('flags a custom format whose sizes clash', () => {
    expect(validateDraft({ ...valid, sideFormat: 'custom', playersPerSide: 9, minSquad: 8 }, today).maxSquad).toMatch(/full side/);
  });

  it('keeps registration optional, but orders the dates when given', () => {
    expect(validateDraft(valid, today)).toEqual({});
    expect(validateDraft({ ...valid, registrationOpens: '2030-11-02', registrationDeadline: '2030-11-01' }, today).registrationDeadline).toMatch(/on or after/);
    expect(validateDraft({ ...valid, registrationDeadline: '2030-11-04' }, today).registrationDeadline).toMatch(/by the start date/);
    expect(validateDraft({ ...valid, registrationOpens: '2030-11-01', registrationDeadline: '2030-11-03' }, today)).toEqual({});
  });

  it('restores a draft saved before these fields existed as 11 a side with no bench', () => {
    const { sideFormat, playersPerSide, minSquad, maxSquad, hasBench, registrationOpens, registrationDeadline, ...legacy } = valid;
    const restored = draftSchema.parse(legacy);
    expect(restored).toMatchObject({ ...legacy, playersPerSide: 11, hasBench: false, registrationOpens, registrationDeadline });
    expect(draftToPayload('t1', restored)).toMatchObject({ players_per_side: 11, min_squad: 11, max_squad: 11 });
  });

  it('saves the side plus the bench, and a bench of none as one side', () => {
    // Older drafts could switch the bench on without a size.
    expect(validateDraft({ ...valid, hasBench: true }, today)).toEqual({});
    const benched = { ...valid, playersPerSide: 8, minSquad: 8, maxSquad: 11, hasBench: true };
    expect(validateDraft(benched, today)).toEqual({});
    expect(draftToPayload('t1', benched)).toMatchObject({ players_per_side: 8, min_squad: 8, max_squad: 11 });
    expect(draftToPayload('t1', { ...benched, hasBench: false })).toMatchObject({ min_squad: 8, max_squad: 8 });
  });
});
