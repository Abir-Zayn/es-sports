/** Added by tab switches inside one match, team or tournament, which replace the screen rather than open a new one. */
export const SWITCHED = { switched: '1' } as const;

/**
 * How a page comes in. The navigator runs these natively, so they cost the JS thread nothing. New pages slide in from
 * the right, and Back slides them out; a tab switch only fades, since nothing was opened.
 */
export function pageAnimation(params: object | undefined, reduceMotion: boolean) {
  if (reduceMotion) return 'none';
  return params && 'switched' in params ? 'fade' : 'slide_from_right';
}
