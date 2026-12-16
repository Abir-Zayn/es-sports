export const OVERLAY_ORIGIN = 'https://essportsbd.com';

export const overlayUrl = (token: string) => `${OVERLAY_ORIGIN}/overlay/${token}`;

/** The link with most of the token hidden, for showing on screen. Copy uses the full link. */
export const maskedOverlayUrl = (token: string) =>
  `${OVERLAY_ORIGIN}/overlay/${token.slice(0, 6)}…${token.slice(-4)}`;

/** Realtime broadcast channel the overlay page listens on; the scorer app sends `refresh` here. */
export const overlayChannel = (token: string) => `overlay:${token}`;
