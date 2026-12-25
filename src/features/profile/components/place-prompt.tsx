import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/features/auth';
import type { Area } from '@/features/places';
import { Sheet } from '@/features/tournament/roster/components/sheet';
import { useTranslation } from '@/i18n';

import { useProfile } from '../profile-provider';
import { PlaceForm } from './place-form';

/** Accounts made from this moment on must say where they play from. Older ones are asked once and may skip. */
export const PLACE_REQUIRED_SINCE = '2026-12-25T00:00:00+06:00';

const storageKey = (userId: string) => `place-prompt-v1.${userId}`;

async function wasAsked(userId: string): Promise<boolean> {
  const key = storageKey(userId);
  return (Platform.OS === 'web' ? globalThis.localStorage.getItem(key) : await SecureStore.getItemAsync(key)) === '1';
}

async function rememberAsked(userId: string): Promise<void> {
  const key = storageKey(userId);
  if (Platform.OS === 'web') globalThis.localStorage.setItem(key, '1');
  else await SecureStore.setItemAsync(key, '1');
}

/**
 * Asks a player without a place where they play from, since that decides which leaderboards they are on. It is the last step
 * of signing up, by email or Google, so a new account answers it before anything else. `children` are the other prompts
 * shown on opening the app; they wait for that answer.
 */
export function PlacePrompt({ children }: { children?: ReactNode }) {
  const { profile, status, savePlace } = useProfile();
  const { session } = useAuth();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  /** The account that could not answer because of an error. It is asked again when the app next opens. */
  const [postponedFor, setPostponedFor] = useState<string | null>(null);
  const isNew = Date.parse(session?.user.created_at ?? '') >= Date.parse(PLACE_REQUIRED_SINCE);
  const needed = status === 'ready' && !profile.areaId;
  const required = needed && isNew && postponedFor !== profile.id;
  const optional = needed && !isNew;
  const askedKey = ['place-prompt-asked', profile.id];
  const asked = useQuery({ queryKey: askedKey, queryFn: () => wasAsked(profile.id), enabled: optional, staleTime: Infinity });
  // The optional question only shows over Home, so it never covers a link someone opened or another prompt's screen.
  const visible = required || (optional && asked.data === false && pathname === '/home');

  const close = () => {
    if (isNew) {
      setPostponedFor(profile.id);
      return;
    }
    queryClient.setQueryData(askedKey, true);
    // Best effort: a failure only means being asked again.
    void rememberAsked(profile.id).catch(() => undefined);
  };
  const save = async (area: Area) => {
    await savePlace(area);
    if (!isNew) close();
  };

  return (
    <>
      <Sheet visible={visible} title={t('places.promptTitle')} onClose={required ? undefined : close}>
        {visible ? <PlaceForm key={profile.id} required={required} onSave={save} onSkip={close} /> : null}
      </Sheet>
      {required || (isNew && status === 'loading') ? null : children}
    </>
  );
}
