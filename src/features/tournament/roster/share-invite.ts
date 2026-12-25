import { openLink } from '@/lib/share';

export { shareText } from '@/lib/share';

export function ownerInviteMessage(a: { fromName: string; teamName: string; tournamentName: string }): string {
  return `${a.fromName} invited you to own ${a.teamName} in ${a.tournamentName} on ES Sports. Open your invitations to accept: ${openLink('invitations')}`;
}
