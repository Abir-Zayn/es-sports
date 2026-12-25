import { enAccount } from './account';
import { enAuth } from './auth';
import { enCommon } from './common';
import { enCommunity } from './community';
import { enHallOfFame } from './hall-of-fame';
import { enHome } from './home';
import { enLegal } from './legal';
import { enMatch } from './match';
import { enMatchFriendly } from './match-friendly';
import { enNotifications } from './notifications';
import { enPlayerInvites } from './player-invites';
import { enProfile } from './profile';
import { enScoring } from './scoring';
import { enScoringCallOff } from './scoring-call-off';
import { enScoringHandover } from './scoring-handover';
import { enScoringReplace } from './scoring-replace';
import { enStreaming } from './streaming';
import { enTestMatch } from './test-match';

export const en = {
  ...enCommon,
  ...enAuth,
  ...enAccount,
  ...enLegal,
  ...enHome,
  ...enProfile,
  ...enCommunity,
  ...enHallOfFame,
  ...enNotifications,
  ...enPlayerInvites,
  ...enMatch,
  ...enMatchFriendly,
  ...enScoring,
  ...enScoringCallOff,
  ...enScoringHandover,
  ...enScoringReplace,
  ...enStreaming,
  ...enTestMatch,
} as const;

export type TranslationKey = keyof typeof en;
export type TranslationDict = Record<TranslationKey, string>;
