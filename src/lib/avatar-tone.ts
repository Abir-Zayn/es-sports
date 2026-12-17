import type { AvatarTone, TeamTone } from '@/theme';

/** The colours a team can pick, in the order they are offered. */
export const teamTones: readonly TeamTone[] = ['green', 'red', 'blue', 'yellow'];

/** A stored colour. An unknown or missing one counts as not picked. */
export const toAvatarTone = (value: string | null | undefined, fallback: AvatarTone = 'neutral'): AvatarTone =>
  teamTones.find((tone) => tone === value) ?? (value === 'neutral' ? 'neutral' : fallback);

/** The colour to show: the picked one, or one chosen from `seed` so the same team or person always gets the same. */
export function resolveTone(tone: AvatarTone, seed: string): TeamTone {
  if (tone !== 'neutral') return tone;
  let hash = 0;
  for (const char of seed.toUpperCase()) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973;
  return teamTones[hash % teamTones.length];
}
