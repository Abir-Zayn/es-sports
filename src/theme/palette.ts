/**
 * Coral Daylight colour roles (see DESIGN.md). Coral is the single signal colour:
 * primary CTA, active tab, selection border, progress fill, focus ring. Everything else is grayscale.
 */
export type Palette = {
  /** Page background (spec `surface-alt`). */
  background: string;
  /** Cards and sheets (spec `surface`). */
  surface: string;
  /** Input fills, inactive chips and list rows (spec `surface-muted`). */
  surfaceRaised: string;
  /** Hairlines, progress tracks, tab-bar top border. */
  border: string;
  /** Dashed outlines, e.g. the "Join a team" circle. */
  outline: string;
  text: string;
  /** Captions and helper copy. */
  textMuted: string;
  /** Coral fill. Never a card background or a wide field. */
  primary: string;
  primaryText: string;
  /** Peach "selected" surface behind coral content (spec `accent-soft`). */
  primarySoft: string;
  /** Lighter coral for two-tone moments (spec `accent-tint`). Use sparingly. */
  primaryTint: string;
  /** Darker coral for artwork bands. */
  primaryDeep: string;
  /** Coral that stays readable as text or a link on `background` / `surface`. */
  link: string;
  live: string;
  /** Text and dot colour on top of `live`. */
  onLive: string;
  /** Categorical amber (toss, winner). A tonal cousin, not a second brand colour. */
  accent: string;
  accentSoft: string;
  /** Categorical blue cousin for info metrics. */
  info: string;
  infoSoft: string;
  /** Completed / positive status. Text-safe on `successSoft`. */
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  dangerSoftText: string;
  overlay: string;
};

const light: Palette = {
  background: '#FAF8F7',
  surface: '#FFFFFF',
  surfaceRaised: '#F2ECE8',
  border: '#E6DDD8',
  outline: '#C7BBB4',
  text: '#161316',
  // Darkened warm neutral to pass WCAG AA for small text on light surfaces.
  textMuted: '#6E625D',
  primary: '#FF6D29',
  primaryText: '#FFFFFF',
  primarySoft: '#FDEEE6',
  primaryTint: '#FF9B6B',
  primaryDeep: '#D95214',
  // Darkened orange for WCAG AA legibility as text/links on light surfaces.
  link: '#C84B0E',
  live: '#FF3B30',
  onLive: '#FFFFFF',
  accent: '#8A5A00',
  accentSoft: '#F6E7C0',
  info: '#3B82F6',
  infoSoft: '#EFF6FF',
  success: '#15803D',
  successSoft: '#DCFCE7',
  danger: '#FF3B30',
  dangerSoft: '#FFE5E3',
  dangerSoftText: '#C4271D',
  overlay: 'rgba(250, 248, 247, 0.85)',
};

/** Signature dark palette: obsidian base (#161316), espresso surface (#453027), vibrant orange (#FF6D29). */
const dark: Palette = {
  background: '#161316',
  surface: '#221C1E',
  surfaceRaised: '#2E2422',
  border: '#3B2D28',
  outline: '#6B5750',
  text: '#FFFFFF',
  textMuted: '#BABABA',
  primary: '#FF6D29',
  primaryText: '#FFFFFF',
  primarySoft: '#453027',
  primaryTint: '#FF9B6B',
  primaryDeep: '#D95214',
  link: '#FF854D',
  live: '#FF453A',
  onLive: '#FFFFFF',
  accent: '#EAB308',
  accentSoft: '#403619',
  info: '#60A5FA',
  infoSoft: '#172554',
  success: '#4ADE80',
  successSoft: 'rgba(34, 197, 94, 0.15)',
  danger: '#FF453A',
  dangerSoft: '#3A1A1A',
  dangerSoftText: '#FF8A80',
  overlay: 'rgba(22, 19, 22, 0.85)',
};

export const palettes = { dark, light } as const;

export type ColorScheme = keyof typeof palettes;
