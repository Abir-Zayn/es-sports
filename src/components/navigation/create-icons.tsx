import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect } from 'react-native-svg';

/** Coloured artwork ported from assets/logo: the + menu choices, and the bat and ball used beside players. */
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

/** A cricket bat, ported from assets/logo/bat-logo.svg. */
export function BatIcon({ size = 24 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 297 297">
      <Path fill="#A56849" d="M48.315,203.357l1.376,6.88c1.409,7.042-0.796,14.321-5.874,19.399l-38.95,38.949c-6.259,6.259-6.473,16.253-0.677,22.79l70.541-70.54l-26.321-26.321C47.777,197.383,47.722,200.39,48.315,203.357z" />
      <Path fill="#935733" d="M259.783,5.651c-7.534-7.534-19.749-7.534-27.283,0L54.189,183.958c-2.939,2.939-4.907,6.616-5.778,10.556l26.321,26.321L274.852,20.719L259.783,5.651z" />
      <Path fill="#935733" d="M4.191,291.376c0.223,0.251,0.436,0.508,0.677,0.749c6.5,6.5,17.039,6.5,23.539,0l38.95-38.949c5.078-5.078,12.358-7.282,19.4-5.873l6.88,1.376c2.967,0.594,5.974,0.538,8.843-0.096l-27.747-27.748L4.191,291.376z" />
      <Path fill="#794C2B" d="M291.347,64.498c7.534-7.534,7.534-19.749,0-27.283l-16.495-16.495L74.732,220.835l27.747,27.748c3.94-0.871,7.618-2.839,10.556-5.778L291.347,64.498z" />
    </Svg>
  );
}

const SEAM_STITCH = { stroke: '#FFECB3', strokeWidth: 5, strokeDasharray: '23 12' } as const;

/** A red cricket ball with its seam, ported from assets/logo/ball-logo.svg. */
export function CricketBallIcon({ size = 24 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="56 56 400 400">
      <Defs>
        <ClipPath id="ball"><Circle cx="256" cy="256" r="200" /></ClipPath>
      </Defs>
      <Circle cx="256" cy="256" r="200" fill="#E53935" />
      <G clipPath="url(#ball)">
        {[204.5, 218.5, 293.5, 307.5].map((x) => <Line key={x} x1={x} y1="64" x2={x} y2="448" {...SEAM_STITCH} />)}
        <Rect x="241.255" y="49.366" width="29.49" height="413.494" fill="#C62828" />
        <Line x1="241.255" y1="56" x2="241.255" y2="456" {...SEAM_STITCH} />
        <Line x1="270.745" y1="56" x2="270.745" y2="456" {...SEAM_STITCH} />
      </G>
      <Circle cx="256" cy="256" r="193" fill="none" stroke="#424242" strokeWidth={14} />
    </Svg>
  );
}
