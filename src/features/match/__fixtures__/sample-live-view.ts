import { wagonBatters } from '@/components/match/__fixtures__/sample-wagon';

import { matchInfo } from './sample-info';
import { innings, liveSnapshot, matchHeader } from './sample-match';
import { oversData } from './sample-overs';
import type { LiveMatchViewData } from '../utils/live-view';

/** A full live match for screen tests. Test data only: the app never shows it. */
export function sampleLiveView(): LiveMatchViewData {
  return {
    source: 'stored',
    tournamentId: null,
    header: { label: matchHeader.label, title: matchHeader.title, subtitle: matchHeader.subtitle, status: 'live', toss: null },
    sides: liveSnapshot.sides,
    summary: liveSnapshot.target,
    currentRunRate: liveSnapshot.currentRunRate,
    requiredRunRate: liveSnapshot.requiredRunRate,
    crease: { batters: liveSnapshot.batters, partnership: liveSnapshot.partnership, bowler: liveSnapshot.bowler },
    recentOvers: oversData.overs,
    wagonBatters,
    innings,
    overs: [oversData],
    info: matchInfo,
    topPlayers: [],
    stream: { label: liveSnapshot.streamLabel, source: liveSnapshot.streamSource },
  };
}
