import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';
import { ScheduleSettings } from '../components/schedule-settings';

it('lets the owner choose how many matches are played at the same time, with or without a matches-per-day choice', async () => {
  const settings = { perDay: 2, firstStartMin: 540, grounds: 2 };
  const { rerender } = await render(<ThemeProvider><ScheduleSettings settings={settings} onChange={jest.fn()} /></ThemeProvider>);
  expect(screen.getByLabelText('Matches at the same time').props.value).toBe('2');
  expect(screen.getByLabelText(/^Matches per day/)).toBeTruthy();
  await rerender(<ThemeProvider><ScheduleSettings settings={settings} onChange={jest.fn()} hidePerDay groupDays={{ value: 1, max: 2, onChange: jest.fn() }} /></ThemeProvider>);
  expect(screen.getByLabelText('Matches at the same time').props.value).toBe('2');
  expect(screen.getByLabelText('Days for group matches, 1 day')).toBeTruthy();
  expect(screen.queryByLabelText(/^Matches per day/)).toBeNull();
});

it('takes the number typed, and refuses more than 10', async () => {
  const onChange = jest.fn();
  await render(<ThemeProvider><ScheduleSettings settings={{ perDay: 2, firstStartMin: 540 }} onChange={onChange} /></ThemeProvider>);
  const input = screen.getByLabelText('Matches at the same time');
  expect(input.props.value).toBe('1');
  await fireEvent.changeText(input, '4');
  expect(onChange).toHaveBeenLastCalledWith({ grounds: 4 });
  await fireEvent.changeText(input, '11');
  expect(onChange).toHaveBeenCalledTimes(1);
  await fireEvent.changeText(input, '10');
  expect(onChange).toHaveBeenLastCalledWith({ grounds: 10 });
  await fireEvent.changeText(input, '');
  await fireEvent(input, 'blur');
  expect(onChange).toHaveBeenLastCalledWith({ grounds: 1 });
});

it('takes the first match time typed as hour, minutes and AM or PM', async () => {
  const onChange = jest.fn();
  await render(<ThemeProvider><ScheduleSettings settings={{ perDay: 2, firstStartMin: 9 * 60 }} onChange={onChange} /></ThemeProvider>);
  expect(screen.getByLabelText('First match at hour').props.value).toBe('9');
  expect(screen.getByLabelText('First match at minutes').props.value).toBe('00');
  await fireEvent.changeText(screen.getByLabelText('First match at hour'), '2');
  expect(onChange).toHaveBeenLastCalledWith({ firstStartMin: 2 * 60 });
  await fireEvent.changeText(screen.getByLabelText('First match at minutes'), '45');
  expect(onChange).toHaveBeenLastCalledWith({ firstStartMin: 9 * 60 + 45 });
  await fireEvent.changeText(screen.getByLabelText('First match at hour'), '13');
  await fireEvent.changeText(screen.getByLabelText('First match at minutes'), '60');
  expect(onChange).toHaveBeenCalledTimes(2);
  await fireEvent.press(screen.getByRole('button', { name: /AM\. Switch to PM/ }));
  expect(onChange).toHaveBeenLastCalledWith({ firstStartMin: 21 * 60 });
});
