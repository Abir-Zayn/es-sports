import { useTranslation } from '@/i18n';

import { fanPick, voteShare, type HallCard } from './awards';
import type { Hall, HallList } from './types';

/** The gold and silver cards: system pick and fan pick for players, the two best for teams. */
export function useHallCards(hall: Hall | undefined, list: HallList, photos: Record<string, string>): HallCard[] {
  const { t } = useTranslation();
  if (!hall) return [];
  const running = hall.status === 'running';
  const runs = (value: number) => ({ label: t('hallOfFame.runs'), value: String(value) });
  const wickets = (value: number) => ({ label: t('hallOfFame.wickets'), value: String(value) });
  if (list === 'team') {
    return hall.teams.map((team, i) => ({
      id: team.id, tier: i === 0 ? 'gold' : 'silver', name: team.name, photo: team.logoUrl,
      badge: t(i > 0 ? 'hallOfFame.runnerUp' : running ? 'hallOfFame.leading' : 'hallOfFame.winner'),
      stats: [
        { label: t('hallOfFame.wins'), value: String(team.wins) }, { label: t('hallOfFame.played'), value: String(team.matches) },
        runs(team.runs), wickets(team.wickets),
      ],
    }));
  }
  const [best] = hall.players;
  const fans = fanPick(hall.players);
  const base = (player: Hall['players'][number]) => ({ id: player.id, name: player.name, subtitle: player.team, photo: photos[player.id] });
  const figures = (player: Hall['players'][number]) => [
    runs(player.runs), wickets(player.wickets), { label: t('hallOfFame.average'), value: player.average == null ? '—' : player.average.toFixed(1) },
  ];
  return [
    ...(best ? [{
      ...base(best), tier: 'gold' as const, badge: t(running ? 'hallOfFame.leading' : 'hallOfFame.systemPick'),
      stats: [{ label: t('hallOfFame.points'), value: best.points.toFixed(1) }, ...figures(best)],
    }] : []),
    ...(fans ? [{
      ...base(fans), tier: 'silver' as const, badge: t(hall.status === 'voting' ? 'hallOfFame.fanLeading' : 'hallOfFame.fanPick'),
      stats: [{ label: t('hallOfFame.votes'), value: `${voteShare(fans, hall.players)}%` }, ...figures(fans)],
    }] : []),
  ];
}
