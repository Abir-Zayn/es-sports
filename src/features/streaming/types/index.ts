export type StreamPlatform = 'youtube' | 'facebook';

export type OverlayColor = 'blue' | 'yellow';
export type OverlayGraphic = 'Lineup' | 'Player card' | 'Over summary' | 'Points table';

/** Matches `tournament_streams.overlay_state`. */
export type OverlayState = {
  color: OverlayColor;
  flashes: boolean;
  milestones: boolean;
  active_graphic: OverlayGraphic | null;
  graphic_expires_at: string | null;
};

/** What every signed-in user may read about a tournament's stream. */
export type TournamentStream = {
  tournamentId: string;
  youtubeUrl: string | null;
  facebookUrl: string | null;
  isLive: boolean;
  activeMatchId: string | null;
  overlayState: OverlayState;
  updatedAt: string;
};

/** The owner's or scorer's view: the public stream plus the overlay token. */
export type TournamentStreamAdmin = TournamentStream & { overlayToken: string };

export type StreamUrlError = 'facebookGroup' | 'youtubeInvalid' | 'facebookInvalid';
export type StreamUrlCheck = { ok: true; url: string | null } | { ok: false; error: StreamUrlError };

export type StreamStatus = 'live' | 'configured' | 'notSetUp';
