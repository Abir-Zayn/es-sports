import { useState } from 'react';

import { Button } from '@/components/ui';
import { useTranslation } from '@/i18n';

import { benchPlayers, overFinishers } from '../engine/replace-player';
import { availableBatters, noOneLeftToBat, oversLabel } from '../engine/score-delivery';
import type { MatchSetup, ScoreState } from '../types';
import { ScorerSheet } from './scorer-sheet';
import { ScorerChoice, ScorerNotice, ScorerRoleLabel, ScorerSection } from './scorer-ui';

/** `replace` with no `inId` ends the innings, as nobody is left to bat. */
export type Replacement = { type: 'bowler'; playerId: string } | { type: 'replace'; outId: string; inId: string | null };
type Props = { kind: 'batter' | 'bowler'; score: ScoreState; setup: MatchSetup; onClose: () => void; onConfirm: (choice: Replacement) => void };

/** Changes a player in the middle of play: an injured batter, or a bowler who does not finish the over. */
export function ReplacementSheet({ kind, score, setup, onClose, onConfirm }: Props) {
  const { t } = useTranslation();
  const batting = kind === 'batter';
  const [outId, setOutId] = useState(batting ? score.strikerId : score.bowlerId);
  const [inId, setInId] = useState<string | null>(null);
  const bench = benchPlayers(setup, score, batting ? score.battingTeam : score.bowlingTeam);
  const team = batting ? availableBatters(score) : overFinishers(score);
  const fromBench = bench.some((p) => p.id === inId);
  const closing = batting && inId === null && noOneLeftToBat(score);
  const choice = (id: string, name: string, detail?: string) =>
    <ScorerChoice key={id} label={name} detail={detail} selected={inId === id} onPress={() => setInId((now) => (now === id ? null : id))} />;
  const confirm = () => {
    if (batting) onConfirm({ type: 'replace', outId, inId });
    else if (inId) onConfirm(fromBench ? { type: 'replace', outId, inId } : { type: 'bowler', playerId: inId });
  };
  return <ScorerSheet visible title={t(batting ? 'scoring.replace.batterTitle' : 'scoring.replace.bowlerTitle')} onClose={onClose}>
    <ScorerNotice>{t(batting ? 'scoring.replace.batterNotice' : 'scoring.replace.bowlerNotice', { name: score.bowlers[score.bowlerId].name })}</ScorerNotice>
    {batting ? <ScorerSection title={t('scoring.replace.whoLeaves')}>
      {[score.strikerId, score.nonStrikerId].map((id) => {
        const b = score.batters[id];
        return <ScorerChoice key={id} label={b.name} selected={outId === id} danger onPress={() => setOutId(id)}
          detail={t('scoring.wicket.batterDetail', { runs: b.runs, balls: b.balls, strike: id === score.strikerId ? t('scoring.wicket.onStrikeSuffix') : '' })} />;
      })}
    </ScorerSection> : null}
    {bench.length > 0 && batting ? <ScorerSection title={t('scoring.replace.bench')}>
      {bench.map((p) => choice(p.id, p.name, ScorerRoleLabel(p.role, t)))}
    </ScorerSection> : null}
    {team.length > 0 ? <ScorerSection title={t(batting ? 'scoring.replace.yetToBat' : 'scoring.replace.playing')}>
      {team.map((p) => choice(p.id, p.name, 'maidens' in p
        ? p.balls > 0 ? t('scoring.over.bowlerStats', { overs: oversLabel(p.balls), runs: p.runs, wickets: p.wickets }) : t('scoring.over.yetToBowl')
        : p.retired ? t('scoring.replace.retiredDetail', { runs: p.runs, balls: p.balls }) : ScorerRoleLabel(p.role, t)))}
    </ScorerSection> : null}
    {bench.length > 0 && !batting ? <ScorerSection title={t('scoring.replace.benchBowler')}>
      {bench.map((p) => choice(p.id, p.name, ScorerRoleLabel(p.role, t)))}
    </ScorerSection> : null}
    {closing ? <ScorerNotice>{t('scoring.replace.noneLeft')}</ScorerNotice>
      : fromBench ? <ScorerNotice>{t('scoring.replace.benchNotice')}</ScorerNotice> : null}
    <Button label={t(closing ? 'scoring.replace.endInnings' : batting ? 'scoring.replace.confirmBatter' : 'scoring.replace.confirmBowler')}
      disabled={inId === null && !closing} onPress={confirm} />
  </ScorerSheet>;
}
