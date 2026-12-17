import { resolveTone, teamTones, toAvatarTone } from '../avatar-tone';

describe('avatar colours', () => {
  it('keeps a picked colour and treats anything unknown as not picked', () => {
    expect(teamTones.map((tone) => toAvatarTone(tone))).toEqual([...teamTones]);
    expect(toAvatarTone('neutral', 'blue')).toBe('neutral');
    expect(toAvatarTone('purple')).toBe('neutral');
    expect(toAvatarTone(null, 'yellow')).toBe('yellow');
  });

  it('gives an unpicked one the same colour every time, and uses all four', () => {
    expect(resolveTone('red', 'AR')).toBe('red');
    expect(resolveTone('neutral', 'AR')).toBe(resolveTone('neutral', 'ar'));
    expect(teamTones).toContain(resolveTone('neutral', ''));
    const seen = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => resolveTone('neutral', `${letter}S`)));
    expect(seen.size).toBe(4);
  });
});
