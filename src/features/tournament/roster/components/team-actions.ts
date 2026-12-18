import CircleSlash from 'lucide-react-native/icons/circle-slash';
import Pencil from 'lucide-react-native/icons/pencil';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import Share2 from 'lucide-react-native/icons/share-2';
import Trash from 'lucide-react-native/icons/trash';
import UserPlus from 'lucide-react-native/icons/user-plus';
import UserX from 'lucide-react-native/icons/user-x';

import { INVITES_ENABLED, type Capabilities } from '../permissions';
import type { RosterTeam } from '../types';
import type { SheetAction } from './action-sheet';

export type TeamHandlers = Record<'onEdit' | 'onInviteOwner' | 'onReinviteOwner' | 'onShareInvite' | 'onCancelInvite' | 'onToggleEliminated' | 'onRemove', (team: RosterTeam) => void>;

/** What the viewer may do with one team besides opening its squad. Empty for someone who may only look. */
export function teamActions(team: RosterTeam, caps: Capabilities, on: TeamHandlers): SheetAction[] {
  const owner = team.owner;
  const declined = owner?.status === 'declined';
  const invites = INVITES_ENABLED && caps.manageTeams;
  const pending = invites && owner?.status === 'pending';
  const all: (SheetAction & { when: boolean })[] = [
    { when: caps.manageTeams || Boolean(team.ownedByMe), icon: Pencil, label: 'Edit name and photos', onPress: () => on.onEdit(team) },
    { when: invites && declined, icon: RotateCcw, label: `Re-invite ${owner?.user.name ?? ''}`, onPress: () => on.onReinviteOwner(team) },
    { when: invites && (!owner || declined), icon: UserPlus, label: declined ? 'Invite someone else' : 'Invite owner', onPress: () => on.onInviteOwner(team) },
    { when: pending, icon: Share2, label: 'Share invite', onPress: () => on.onShareInvite(team) },
    { when: pending && caps.settleInvites !== false, icon: UserX, label: 'Cancel owner invite', onPress: () => on.onCancelInvite(team) },
    { when: caps.disbandTeams, icon: team.eliminated ? RotateCcw : CircleSlash, label: team.eliminated ? 'Bring back' : 'Mark as eliminated', onPress: () => on.onToggleEliminated(team) },
    { when: caps.disbandTeams, icon: Trash, label: 'Remove from tournament', destructive: true, onPress: () => on.onRemove(team) },
  ];
  return all.filter((action) => action.when).map(({ when: _when, ...action }) => action);
}
