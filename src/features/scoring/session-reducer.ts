import { t } from '@/i18n';
import { createInnings } from './engine/create-innings';
import { declareInnings, endDay } from './engine/match-days';
import { matchOutcome } from './engine/match-outcome';
import { changeBowler, replaceBatter, replaceBowler } from './engine/replace-player';
import { applyDelivery, chooseBowler, swapEnds } from './engine/score-delivery';
import { initialSetup } from '@/features/scoring/setup-defaults';
import type { CalledOff, Delivery, DeliveryInput, InningsNumber, MatchSetup, OverlaySettings, ScoreState, ShotDraft } from './types';

/** One accepted state change. The match store saves these, so each carries what a saved row needs. */
export type AuditEvent =
  | { id: string; type: 'start'; innings: InningsNumber; strikerId: string; nonStrikerId: string; bowlerId: string }
  | { id: string; type: 'delivery'; deliveryId: string; innings: InningsNumber; nonStrikerId: string; delivery: Delivery }
  | { id: string; type: 'bowler'; innings: InningsNumber; playerId: string }
  /** `inId` is null when nobody was left to bat, which ends the innings. */
  | { id: string; type: 'replace'; innings: InningsNumber; side: 'batting' | 'bowling'; outId: string; inId: string | null }
  | { id: string; type: 'swap' | 'declare' | 'stumps'; innings: InningsNumber }
  | { id: string; type: 'shot'; deliveryId?: string; angle?: number }
  | { id: string; type: 'record-shots'; value: boolean }
  | { id: string; type: 'undo'; deliveryId: string };

export type ScorerSession = {
  setup: MatchSetup;
  score: ScoreState | null;
  history: { score: ScoreState; deliveryId: string }[];
  audit: AuditEvent[];
  pendingShot: ShotDraft | null;
  /** Set when the match was called off. It is saved as the result, not as a ball, so nothing else can change until it is resumed. */
  calledOff: CalledOff | null;
  overlay: OverlaySettings;
};
export const newSession = (setup: MatchSetup = initialSetup): ScorerSession => ({
  setup, score: null, history: [], audit: [], pendingShot: null, calledOff: null,
  overlay: { flashes: true, milestones: true, color: 'blue' },
});
export type ScorerAction =
  | { type: 'setup'; value: MatchSetup }
  | { type: 'start' | 'undo' | 'swap'; id: string }
  /** Test matches only: the batting side declares, or the day's play ends early. */
  | { type: 'declare' | 'stumps'; id: string }
  | { type: 'delivery'; input: DeliveryInput; id: string }
  | { type: 'bowler'; playerId: string; id: string }
  /** An injured batter, or the bowler, is replaced; see `engine/replace-player.ts`. */
  | { type: 'replace'; outId: string; inId: string | null; id: string }
  | { type: 'shot'; angle?: number; id: string }
  | { type: 'record-shots'; value: boolean; id: string }
  | { type: 'overlay'; value: OverlaySettings }
  /** Ends the match without playing on, before or after the first ball; `resume` takes that back. */
  | { type: 'call-off'; winner: CalledOff['winner'] }
  | { type: 'resume' };

export function scorerReducer(state: ScorerSession, action: ScorerAction): ScorerSession {
  if (action.type === 'resume') return { ...state, calledOff: null };
  if (action.type === 'call-off') {
    // A match that was played out keeps its result.
    return state.calledOff || (state.score && matchOutcome(state.score)) ? state : { ...state, calledOff: { winner: action.winner } };
  }
  if (action.type === 'setup') return { ...state, setup: action.value };
  if (action.type === 'overlay') return { ...state, overlay: action.value };
  if (state.calledOff || state.audit.some((event) => event.id === action.id)) return state;
  const log = (event: AuditEvent) => [...state.audit, event];
  if (action.type === 'start') {
    const score = createInnings(state.setup, state.score ?? undefined);
    return {
      ...state, score, history: [], pendingShot: null,
      audit: log({
        id: action.id, type: 'start', innings: score.innings,
        strikerId: score.strikerId, nonStrikerId: score.nonStrikerId, bowlerId: score.bowlerId,
      }),
    };
  }
  if (!state.score) return state;
  if (action.type === 'record-shots') {
    if (state.setup.recordShots === action.value && (action.value || !state.pendingShot)) return state;
    return {
      ...state,
      setup: { ...state.setup, recordShots: action.value },
      pendingShot: action.value ? state.pendingShot : null,
      audit: log({ id: action.id, type: 'record-shots', value: action.value }),
    };
  }
  if (action.type === 'undo') {
    const previous = state.history.at(-1);
    if (!previous) return state;
    return {
      ...state, score: previous.score, setup: { ...state.setup, playingXi: previous.score.playingXi }, pendingShot: null, history: state.history.slice(0, -1),
      audit: log({ id: action.id, type: 'undo', deliveryId: previous.deliveryId }),
    };
  }
  const innings = state.score.innings;
  const undoStep = [...state.history, { score: state.score, deliveryId: action.id }];
  if (action.type === 'bowler') {
    const audit = log({ id: action.id, type: 'bowler', innings, playerId: action.playerId });
    // Choosing the next over's bowler is undone with the ball before it; a change mid-over is undone on its own.
    if (state.score.awaitingBowler) return { ...state, score: chooseBowler(state.score, action.playerId), audit };
    // A second tap on the same bowler changes nothing.
    return state.pendingShot || state.score.bowlerId === action.playerId ? state : { ...state, score: changeBowler(state.score, action.playerId), audit, history: undoStep };
  }
  if (action.type === 'replace') {
    const { outId, inId } = action;
    const batting = outId === state.score.strikerId || outId === state.score.nonStrikerId;
    // A second tap finds the player already gone.
    if (state.pendingShot || state.score.complete || (!batting && outId !== state.score.bowlerId)) return state;
    const incoming = state.setup.teams[batting ? state.score.battingTeam : state.score.bowlingTeam].players.find((p) => p.id === inId) ?? null;
    if (inId && !incoming) throw new Error(t('scoring.errors.chooseReplacement'));
    const score = (batting ? replaceBatter : replaceBowler)(state.score, outId, incoming);
    return {
      ...state, score, setup: { ...state.setup, playingXi: score.playingXi }, history: undoStep,
      audit: log({ id: action.id, type: 'replace', innings, side: batting ? 'batting' : 'bowling', outId, inId }),
    };
  }
  if (action.type === 'swap') return {
    ...state, score: swapEnds(state.score), audit: log({ id: action.id, type: 'swap', innings }), history: undoStep,
  };
  if (action.type === 'declare' || action.type === 'stumps') {
    if (state.pendingShot) return state;
    return {
      ...state, score: action.type === 'declare' ? declareInnings(state.score) : endDay(state.score),
      audit: log({ id: action.id, type: action.type, innings }), history: undoStep,
    };
  }
  if (action.type === 'shot') {
    const update = (deliveries: ScoreState['currentOver']) => deliveries.map((d) =>
      d.id === state.pendingShot?.deliveryId ? { ...d, angle: action.angle } : d);
    const shot = [...state.score.currentOver, ...(state.score.lastOver?.deliveries ?? [])]
      .find((d) => d.id === state.pendingShot?.deliveryId);
    const angle = action.angle;
    return {
      ...state, pendingShot: null,
      audit: log({ id: action.id, type: 'shot', deliveryId: state.pendingShot?.deliveryId, angle }),
      score: {
        ...state.score, currentOver: update(state.score.currentOver),
        shots: shot && angle !== undefined && Number.isFinite(angle)
          ? [...state.score.shots, { batterId: shot.batterId, runs: shot.runs, angle }] : state.score.shots,
        lastOver: state.score.lastOver ? {
          ...state.score.lastOver, deliveries: update(state.score.lastOver.deliveries),
        } : null,
      },
    };
  }
  if (action.type !== 'delivery' || state.pendingShot) return state;
  const score = applyDelivery(state.score, action.input, action.id);
  if (score === state.score) return state;
  const delivery = [...score.currentOver, ...(score.lastOver?.deliveries ?? [])].find((d) => d.id === action.id)!;
  return {
    ...state, score,
    audit: log({
      id: action.id, type: 'delivery', deliveryId: action.id, innings,
      nonStrikerId: state.score.nonStrikerId, delivery,
    }),
    history: undoStep,
    pendingShot: state.setup.recordShots && ['runs', 'no-ball'].includes(action.input.kind) && action.input.runs > 0 ? {
      deliveryId: action.id, runs: action.input.runs, batter: state.score.batters[state.score.strikerId].name,
      ball: delivery.ball,
    } : null,
  };
}
