import { useState } from 'react';

import { Button } from '@/components/ui';
import { useTranslation } from '@/i18n';

import { calledOffText } from '../data/match-result';
import { useScorer } from '../scorer-provider';
import { teamCodes } from '../setup-defaults';
import type { TeamCode } from '../types';
import { useScorerRoutes } from '../use-scorer-routes';
import { ScorerFrame, ScorerChoice, ScorerHeader, ScorerNotice } from './scorer-ui';
import { ScorerSheet } from './scorer-sheet';
import { SyncBadge } from './sync-badge';

/** Ends a match that will not be played any further. The sheet asks for the result, so one tap never ends it. */
export function CallOffButton() {
  const { setup, dispatch } = useScorer();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<TeamCode | 'draw' | null>(null);
  const close = () => { setOpen(false); setChoice(null); };
  const confirm = () => {
    if (!choice) return;
    close();
    dispatch({ type: 'call-off', winner: choice === 'draw' ? null : choice });
  };
  return <>
    <Button label={t('scoring.callOff.button')} variant="ghost" size="compact" onPress={() => setOpen(true)} />
    {open ? <ScorerSheet visible title={t('scoring.callOff.title')} onClose={close}>
      <ScorerNotice>{t('scoring.callOff.notice')}</ScorerNotice>
      <ScorerChoice label={t('scoring.callOff.draw')} detail={t('scoring.callOff.drawDetail')} selected={choice === 'draw'} onPress={() => setChoice('draw')} />
      {teamCodes.map((code) => <ScorerChoice key={code} label={t('scoring.callOff.wins', { team: setup.teams[code].team.name })}
        detail={t('scoring.callOff.winsDetail')} selected={choice === code} onPress={() => setChoice(code)} />)}
      <ScorerNotice>{t('scoring.callOff.keep')}</ScorerNotice>
      <Button label={t('scoring.callOff.confirm')} disabled={!choice} onPress={confirm} />
    </ScorerSheet> : null}
  </>;
}

/** Shown in place of scoring once the match is called off: the result, and the way back if it was a mistake. */
export function CalledOffPage() {
  const { setup, calledOff, dispatch, sync } = useScorer();
  const { t, locale } = useTranslation();
  const routes = useScorerRoutes();
  if (!calledOff) return null;
  return <ScorerFrame footer={<>
    <Button label={t('scoring.callOff.done')} onPress={routes.leave} />
    <Button label={t('scoring.callOff.resume')} variant="secondary" onPress={() => dispatch({ type: 'resume' })} />
  </>}>
    <ScorerHeader centered title={t('scoring.callOff.pageTitle')} subtitle={setup.title} onBack={routes.leave} />
    {sync.status === 'error' ? <SyncBadge sync={sync} /> : null}
    <ScorerNotice>{calledOffText(calledOff, (code) => setup.teams[code].team.name, locale)}</ScorerNotice>
    <ScorerNotice>{t('scoring.callOff.resumeDetail')}</ScorerNotice>
  </ScorerFrame>;
}
