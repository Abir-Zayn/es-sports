import type { TranslationDict } from '../en';
import { bnAccount } from './account';
import { bnAuth } from './auth';
import { bnCommon } from './common';
import { bnCommunity } from './community';
import { bnHallOfFame } from './hall-of-fame';
import { bnHome } from './home';
import { bnLegal } from './legal';
import { bnMatch } from './match';
import { bnMatchFriendly } from './match-friendly';
import { bnNotifications } from './notifications';
import { bnProfile } from './profile';
import { bnScoring } from './scoring';
import { bnScoringHandover } from './scoring-handover';
import { bnStreaming } from './streaming';
import { bnTestMatch } from './test-match';

export const bn: TranslationDict = {
  ...bnCommon,
  ...bnAuth,
  ...bnAccount,
  ...bnLegal,
  ...bnHome,
  ...bnProfile,
  ...bnCommunity,
  ...bnHallOfFame,
  ...bnNotifications,
  ...bnMatch,
  ...bnMatchFriendly,
  ...bnScoring,
  ...bnScoringHandover,
  ...bnStreaming,
  ...bnTestMatch,
};
