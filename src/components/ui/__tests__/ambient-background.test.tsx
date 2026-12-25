import { render, screen } from '@testing-library/react-native';
import { Text, useColorScheme } from 'react-native';

import { ThemeProvider } from '@/theme';

import { AmbientBackground } from '../ambient-background';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: jest.fn() }));

test('renders children over the ambient radial edge background in dark and light themes', async () => {
  const scheme = jest.mocked(useColorScheme);
  scheme.mockReturnValue('dark');
  const view = await render(
    <ThemeProvider>
      <AmbientBackground>
        <Text>Screen Content</Text>
      </AmbientBackground>
    </ThemeProvider>,
  );
  expect(screen.getByText('Screen Content')).toBeTruthy();

  scheme.mockReturnValue('light');
  await view.rerender(
    <ThemeProvider>
      <AmbientBackground>
        <Text>Screen Content</Text>
      </AmbientBackground>
    </ThemeProvider>,
  );
  expect(screen.getByText('Screen Content')).toBeTruthy();
});
