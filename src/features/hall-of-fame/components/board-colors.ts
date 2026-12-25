/** The honours board: a night ground lit by electric blue. Fixed in both themes, as it is an object, not app chrome. */
export const BOARD = {
  top: '#0A1B40', bottom: '#040916', edge: '#1D4FA3',
  electric: '#5CB3FF', electricInk: '#1257C7', electricWash: 'rgba(37, 131, 255, 0.16)', glow: '#2583FF', core: '#D9F1FF', ember: '#FF9B6B',
  bat: '#14356F', ball: '#2558AE', ballShade: '#0A1A3E', halo: 'rgba(37, 131, 255, 0.35)',
  /** Buttons on the board; white reads on it. */
  action: '#1769EB', actionText: '#FFFFFF',
  ink: '#F2F8FF', inkMuted: '#A9BEDD', wash: 'rgba(140, 195, 255, 0.14)',
} as const;
