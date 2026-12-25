import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { LoginScreen } from '../screens/login-screen';
import { offerToSaveLogin, pickSavedLogin } from '../server/saved-login';

const mockManager = { save: jest.fn(), pick: jest.fn() };
const mockSignIn = jest.fn();
// Inherits the rest of `expo`, so its lazy exports are not all loaded.
jest.mock('expo', () => Object.create(jest.requireActual('expo'), { requireOptionalNativeModule: { value: (name: string) => (name === 'PasswordManager'
  ? { save: (...login: string[]) => mockManager.save(...login), pick: () => mockManager.pick() } : null) } }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn(), dismissTo: jest.fn() }, Link: jest.requireActual('react-native').Text }));
jest.mock('../components/social-options', () => ({ SocialOptions: () => null }));
jest.mock('../server/sign-in', () => ({ ...jest.requireActual('../server/sign-in'), signInWithEmail: (input: unknown) => mockSignIn(input) }));

const LOGIN = { email: 'fan@example.com', password: 'correct horse' };

async function open() {
  return render(<ThemeProvider><LoginScreen /></ThemeProvider>);
}
const logIn = () => fireEvent.press(screen.getAllByText('Log in').at(-1)!);
const type = async () => {
  await fireEvent.changeText(screen.getByLabelText('Email Address'), LOGIN.email);
  await fireEvent.changeText(screen.getByLabelText('Password'), LOGIN.password);
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSignIn.mockResolvedValue({ ok: true });
  mockManager.save.mockResolvedValue(true);
});

test('a saved login fills the form, logs in, and is not offered for saving again', async () => {
  mockManager.pick.mockResolvedValue(LOGIN);
  await open();
  await waitFor(() => expect(screen.getByLabelText('Password').props.value).toBe(LOGIN.password));
  expect(mockSignIn).not.toHaveBeenCalled();
  await logIn();
  await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith(LOGIN));
  expect(mockManager.save).not.toHaveBeenCalled();
});

test('a wrong password is never offered for saving; the right one is', async () => {
  mockManager.pick.mockResolvedValue(null);
  mockSignIn.mockResolvedValueOnce({ ok: false, message: 'Wrong email or password.' });
  await open();
  await type();
  await logIn();
  await waitFor(() => expect(mockSignIn).toHaveBeenCalledTimes(1));
  expect(mockManager.save).not.toHaveBeenCalled();
  await logIn();
  await waitFor(() => expect(mockManager.save).toHaveBeenCalledWith(LOGIN.email, LOGIN.password));
});

test('closing the sheet stops it asking again, until a login is saved', async () => {
  await offerToSaveLogin(LOGIN);
  mockManager.pick.mockResolvedValue(null);
  expect(await pickSavedLogin()).toBeNull();
  await pickSavedLogin();
  expect(mockManager.pick).toHaveBeenCalledTimes(1);
  await offerToSaveLogin(LOGIN);
  mockManager.pick.mockRejectedValue(new Error('no provider'));
  expect(await pickSavedLogin()).toBeNull();
  expect(mockManager.pick).toHaveBeenCalledTimes(2);
});
