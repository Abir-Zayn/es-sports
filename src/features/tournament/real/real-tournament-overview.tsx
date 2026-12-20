import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import CircleDot from 'lucide-react-native/icons/circle-dot';
import Hourglass from 'lucide-react-native/icons/hourglass';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import Pencil from 'lucide-react-native/icons/pencil';
import Repeat from 'lucide-react-native/icons/repeat';
import Ruler from 'lucide-react-native/icons/ruler';
import Shirt from 'lucide-react-native/icons/shirt';
import Timer from 'lucide-react-native/icons/timer';
import UserCog from 'lucide-react-native/icons/user-cog';

import { SettingsGroup, SettingsRow } from '@/components/ui';
import { LiveStreamBanner, ManageStreamingEntry, useTournamentStream } from '@/features/streaming';
import { SyncPanel } from '@/features/team/sync/sync-panel';
import { formatDate } from '@/i18n';

import { localDateKey, oversLabel } from '../create/draft';
import { fetchTournamentTeams, tournamentKey, type StaffRecord, type TournamentRecord } from '../data/tournament-repository';
import { OverviewSection, PersonRow, StatusCard, TeamsProgress } from './overview/overview-cards';
import { dateRange, overviewStatus } from './overview/overview-status';
import { CloseTournamentRow, TournamentWinnerCard } from './tournament-close-card';

type Props = { tournament: TournamentRecord; staff: StaffRecord[]; canManage: boolean; isOwner: boolean; userId: string; onManage: () => void };

/**
 * Where the tournament stands, the teams that joined, its rules and who runs it, then the organiser's tools.
 * No tournament images here: the cover and profile photo belong on the Home card.
 */
export function RealTournamentOverview({ tournament: t, staff, canManage, isOwner, userId, onManage }: Props) {
  const router = useRouter();
  const stream = useTournamentStream(t.id);
  const teams = useQuery({ queryKey: [...tournamentKey(t.id), 'teams'], queryFn: () => fetchTournamentTeams(t.id) });
  const today = localDateKey(new Date());
  const status = overviewStatus(t, today);
  const owner = staff.find((member) => member.role === 'owner');
  const moderators = staff.filter((member) => member.role === 'moderator');
  const registration = !t.registrationDeadline
    ? ''
    : t.registrationDeadline < today ? 'Registration closed' : `Registration closes ${formatDate(t.registrationDeadline, 'd MMM')}`;
  const showTools = !t.closedAt && (canManage || isOwner);

  return (
    <>
      <TournamentWinnerCard tournament={t} />
      <LiveStreamBanner stream={stream.data} title={t.name} />
      <StatusCard status={status} dates={dateRange(t.startDate, t.endDate, (d, p) => formatDate(d, p))}
        venue={`${t.venue}, ${t.city}`} registration={registration} />

      <OverviewSection title="Teams">
        <TeamsProgress joined={teams.data ? teams.data.length : null} planned={t.teamsPlanned} />
      </OverviewSection>

      <OverviewSection title="Rules">
        <SettingsGroup>
          <SettingsRow icon={Timer} label="Match length" value={oversLabel(t.overs)} />
          {t.minOversPerBowler ? <SettingsRow icon={Hourglass} label="Overs per bowler" value={`At least ${t.minOversPerBowler}`} /> : null}
          <SettingsRow icon={CircleDot} label="Ball" value={t.ball} />
          {t.shortPitch ? <SettingsRow icon={Ruler} label="Short pitch" value="A six is out" /> : null}
          {t.groupsPlanned > 1
            ? <SettingsRow icon={LayoutGrid} label="Groups" value={String(t.groupsPlanned)} />
            : <SettingsRow icon={Repeat} label="Format" value="Round robin" />}
          <SettingsRow icon={Shirt} label="Players a side" value={`${t.playersPerSide} · squad ${t.minSquad} to ${t.maxSquad}`} />
        </SettingsGroup>
      </OverviewSection>

      {owner || moderators.length > 0 ? (
        <OverviewSection title="Organisers">
          <SettingsGroup>
            {owner ? <PersonRow person={owner.user} role="Organiser" /> : null}
            {moderators.map((member) => <PersonRow key={member.user.id} person={member.user} role="Moderator" />)}
          </SettingsGroup>
        </OverviewSection>
      ) : null}

      {showTools ? (
        <OverviewSection title="Organiser tools">
          <SettingsGroup>
            {canManage ? <SettingsRow icon={UserCog} label="Manage teams and staff" onPress={onManage} /> : null}
            {isOwner ? <ManageStreamingEntry tournamentId={t.id} stream={stream.data} /> : null}
            {isOwner ? (
              <SettingsRow icon={Pencil} label="Edit tournament" onPress={() => router.push({ pathname: '/tournament/edit', params: { tournamentId: t.id } })} />
            ) : null}
            {isOwner ? <CloseTournamentRow tournament={t} userId={userId} /> : null}
          </SettingsGroup>
        </OverviewSection>
      ) : null}
      {/* Once closed, the owner sends the results to each team's record. */}
      {isOwner && t.closedAt && teams.data && teams.data.length > 0 ? (
        <SyncPanel target={{ tournamentId: t.id }} teams={teams.data.map(({ team }) => ({
          id: team.id, name: team.name, short: team.shortName, tone: team.tone, logoUrl: team.logoUrl }))} />
      ) : null}
    </>
  );
}
