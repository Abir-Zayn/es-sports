import { router } from 'expo-router';

import { SegmentedControl } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { SWITCHED } from '@/lib/page-animation';
import { dp } from '@/theme';

const ROUTES = { login: '/login', signUp: '/sign-up' } as const;
export type AuthTab = keyof typeof ROUTES;

/** Switches between logging in and creating an account. The page fades, since the frame around the form stays put. */
export function AuthTabs({ selected }: { selected: AuthTab }) {
  const { t } = useTranslation();
  return (
    <SegmentedControl
      options={[
        { id: 'login', label: t('auth.login.submit') },
        { id: 'signUp', label: t('auth.signUp.submit') },
      ]}
      selected={selected}
      onSelect={(id) => {
        if (id !== selected) router.replace({ pathname: ROUTES[id], params: SWITCHED });
      }}
      height={dp(48)}
      accessibilityLabel={t('auth.tabsA11y')}
    />
  );
}
