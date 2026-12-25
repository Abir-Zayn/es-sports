import { Link } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, ErrorSnackbar, PasswordField, Text, TextField } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { AuthLayout } from '../components/auth-layout';
import { resendConfirmation } from '../server/resend-confirmation';
import { offerToSaveLogin, pickSavedLogin, type SavedLogin } from '../server/saved-login';
import { signInSchema, signInWithEmail } from '../server/sign-in';
import { SocialOptions } from '../components/social-options';

type FieldErrors = { email?: string; password?: string };

export function LoginScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const picked = useRef<SavedLogin | null>(null);

  // Fills in a login saved on this phone. The person still presses Log in.
  useEffect(() => {
    let open = true;
    void pickSavedLogin().then((login) => {
      if (!open || !login) return;
      picked.current = login;
      setEmail(login.email);
      setPassword(login.password);
    });
    return () => { open = false; };
  }, []);

  async function submit() {
    if (inFlight.current) return;
    setFormError(null);
    setNotice(null);
    setConfirmationEmail(null);
    const parsed = signInSchema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors({ email: flat.email?.[0], password: flat.password?.[0] });
      return;
    }
    setErrors({});
    inFlight.current = true;
    setLoading(true);
    const result = await signInWithEmail(parsed.data);
    setLoading(false);
    inFlight.current = false;
    // The session guard navigates only after Supabase emits SIGNED_IN.
    if (!result.ok) {
      setFormError(result.message);
      if (result.needsConfirmation) setConfirmationEmail(parsed.data.email);
      return;
    }
    const { email: usedEmail, password: usedPassword } = parsed.data;
    if (picked.current?.email !== usedEmail || picked.current.password !== usedPassword) void offerToSaveLogin(parsed.data);
  }

  async function resend() {
    if (inFlight.current || !confirmationEmail) return;
    inFlight.current = true;
    setLoading(true);
    setNotice(null);
    const result = await resendConfirmation(confirmationEmail);
    if (result.ok) setNotice(t('auth.login.resentNotice'));
    else setFormError(result.message);
    setLoading(false);
    inFlight.current = false;
  }

  return (
    <AuthLayout tab="login" title={t('auth.login.title')} subtitle={t('auth.login.subtitle')}>
      <View style={styles.form}>
        <TextField
          label={t('auth.emailAddress')}
          value={email}
          editable={!loading}
          onChangeText={setEmail}
          error={errors.email}
          placeholder={t('auth.emailPlaceholder')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <PasswordField
          ref={passwordRef}
          placeholder={t('auth.passwordPlaceholder')}
          value={password}
          editable={!loading}
          onChangeText={setPassword}
          error={errors.password}
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        <Link href="/forgot-password" style={styles.forgot}>
          {t('auth.login.forgot')}
        </Link>
        <ErrorSnackbar message={formError} />
        {notice ? <Text variant="caption" accessibilityLiveRegion="polite">{notice}</Text> : null}
        <Button label={t('auth.login.submit')} onPress={submit} loading={loading} />
        {confirmationEmail ? <Button label={t('auth.login.resend')} variant="secondary" onPress={resend} disabled={loading} /> : null}
      </View>

      <SocialOptions />
    </AuthLayout>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    form: { gap: spacing.lg },
    // The padding fills the gaps above and below, so the small text is a comfortable tap without taking more room.
    forgot: { ...typography.bodySm, alignSelf: 'flex-end', color: colors.link, paddingVertical: spacing.lg, marginVertical: -spacing.lg },
  });
