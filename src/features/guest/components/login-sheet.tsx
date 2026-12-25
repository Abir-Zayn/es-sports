import { Button, Text } from '@/components/ui';
import { Sheet } from '@/features/tournament/roster/components/sheet';
import { useTranslation } from '@/i18n';

type Props = { visible: boolean; onClose: () => void; onLogin: () => void; onSignUp: () => void };

/** Shown when a visitor taps something that needs an account: what it opens up, and the two ways in. */
export function LoginSheet({ visible, onClose, onLogin, onSignUp }: Props) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} title={t('watch.sheetTitle')} onClose={onClose}>
      <Text muted>{t('watch.sheetBody')}</Text>
      <Button label={t('auth.signUp.submit')} onPress={onSignUp} />
      <Button label={t('auth.login.submit')} variant="secondary" onPress={onLogin} />
    </Sheet>
  );
}
