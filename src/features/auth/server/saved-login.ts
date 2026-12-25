import { requireOptionalNativeModule } from 'expo';

export type SavedLogin = { email: string; password: string };

type PasswordManager = {
  save(email: string, password: string): Promise<boolean>;
  pick(): Promise<SavedLogin | null>;
};

// Android only (modules/password-manager). It is missing on iPhone, where Keychain works from the fields themselves,
// and in an app installed before it was added; both simply skip it.
const manager = requireOptionalNativeModule<PasswordManager>('PasswordManager');

// Someone who closed the sheet, or has nothing saved, is not asked again until the app restarts or a login is saved.
let declined = false;

/** Shows the phone's saved logins for this app. Null when there is none or the person closed the sheet. */
export async function pickSavedLogin(): Promise<SavedLogin | null> {
  if (!manager || declined) return null;
  const login = await manager.pick().catch(() => null);
  declined = login === null;
  return login;
}

/** Offers to save a login that just worked in the phone's password manager. Never fails the login itself. */
export async function offerToSaveLogin({ email, password }: SavedLogin): Promise<void> {
  const saved = await manager?.save(email, password).catch(() => false);
  if (saved) declined = false;
}
