import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

/** The coloured artwork for the + menu choices, ported from assets/logo/{cricket-cup,friendly-match,test-match}.svg. */
type Props = { size?: number };

export function CupIcon({ size = 36 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Path d="M18 14H8v6a10 10 0 0 0 11 10" stroke="#E39A1F" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M46 14h10v6a10 10 0 0 1-11 10" stroke="#E39A1F" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M16 8h32v16a16 16 0 0 1-32 0V8z" fill="#F5B83D" stroke="#F5B83D" strokeWidth={4} strokeLinejoin="round" />
      <Path d="M22 14v10a10 10 0 0 0 4 8" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
      <Rect x="28" y="38" width="8" height="12" rx="2" fill="#E39A1F" />
      <Rect x="18" y="50" width="28" height="8" rx="4" fill="#2B4C7E" />
    </Svg>
  );
}

export function FriendlyIcon({ size = 36 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <G transform="rotate(-42 32 35)">
        <Rect x="29.5" y="41" width="5" height="16" rx="2.5" fill="#2B4C7E" />
        <Rect x="26" y="10" width="12" height="33" rx="6" fill="#D49B5A" />
      </G>
      <G transform="rotate(42 32 35)">
        <Rect x="29.5" y="41" width="5" height="16" rx="2.5" fill="#2B4C7E" />
        <Rect x="26" y="10" width="12" height="33" rx="6" fill="#E8B87D" />
        <Path d="M32 15v23" stroke="#D49B5A" strokeWidth={1.8} strokeLinecap="round" />
      </G>
      <Circle cx="32" cy="13" r="7.5" fill="#C83E3B" />
      <Path d="M26.5 9.5Q32 13 37.5 16.5" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" strokeDasharray="2 2.2" />
    </Svg>
  );
}

export function TestIcon({ size = 36 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" fill="#B91C1C" stroke="#7F1D1D" strokeWidth={1.5} />
      <Path d="M5.5 7.5Q12 11 16.5 18.5" stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round" strokeDasharray="2 2.2" />
      <Path d="M7.5 5.5Q14 9 18.5 16.5" stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round" strokeDasharray="2 2.2" />
    </Svg>
  );
}
