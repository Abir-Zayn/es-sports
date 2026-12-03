import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme, type ColorScheme } from '@/theme';

type Paint = {
  skyTop: string; skyBottom: string; cloud: string; cloudShade: string;
  roof: string; tierUpper: string; fascia: string; tierLower: string; seatRow: string; board: string;
  vip: string; glass: string; mast: string; lampHead: string; lamp: string;
  grassFar: string; grassNear: string; pitchFar: string; pitchNear: string;
};

// Artwork colours, not UI roles: an overcast day in light mode, a black floodlit night in dark mode.
const paints: Record<ColorScheme, Paint> = {
  light: {
    skyTop: '#8FA6BC', skyBottom: '#E3EAF0', cloud: '#FFFFFF', cloudShade: '#C3CEDA',
    roof: '#5B6672', tierUpper: '#AEB8C2', fascia: '#EEF1F4', tierLower: '#D3DAE0', seatRow: '#E3B23C', board: '#3F6FB5',
    vip: '#F2EEE6', glass: '#6E8CA6', mast: '#7A8590', lampHead: '#8B95A0', lamp: '#C9D0D6',
    grassFar: '#3F8F3A', grassNear: '#63B24E', pitchFar: '#C9B47A', pitchNear: '#E2D2A0',
  },
  dark: {
    skyTop: '#000000', skyBottom: '#0A0F1A', cloud: '#000000', cloudShade: '#000000',
    roof: '#14181E', tierUpper: '#232A33', fascia: '#4A5560', tierLower: '#2E3640', seatRow: '#C9962B', board: '#1F3F73',
    vip: '#3A3F48', glass: '#FFD98A', mast: '#3A434D', lampHead: '#59636E', lamp: '#FFFDF0',
    grassFar: '#1E6B2C', grassNear: '#3FA046', pitchFar: '#BFA76A', pitchNear: '#E8D9A6',
  },
};
const GLOW = '#FFF4C9';
const WHITE = '#FFFFFF';

// [x, y, scale] in the 800x350 drawing.
const CLOUDS = [[130, 62, 1.3], [360, 40, 1], [600, 72, 1.5], [760, 30, 0.9], [470, 108, 0.8], [40, 112, 0.9]] as const;
const STARS = [[60, 30], [150, 80], [230, 24], [300, 66], [390, 36], [455, 90], [540, 22], [610, 60], [700, 34], [760, 84], [95, 120], [690, 116]] as const;
// Outer towers stand higher because the bowl rises towards the viewer at the sides.
const TOWERS = [[110, 40], [285, 96], [515, 96], [690, 40]] as const;
const LAMPS = [[-10, 5], [-10, 13], [0, 5], [0, 13], [10, 5], [10, 13]] as const;
const beam = (x: number, y: number) => {
  const mid = x + (400 - x) * 0.5;
  return `M${x} ${y + 9} L${mid - 170} 350 L${mid + 170} 350 Z`;
};

/**
 * One edge of the bowl: [y at the centre, extra drop at the sides]. It curves in from the left,
 * runs straight across the middle, then curves out to the right, so the stand reads as a bowl.
 */
type Edge = readonly [number, number];
const edge = ([c, k]: Edge) => `M0 ${c + k} Q150 ${c} 300 ${c} L500 ${c} Q650 ${c} 800 ${c + k}`;
const band = (top: Edge, [c, k]: Edge) => `${edge(top)} L800 ${c + k} Q650 ${c} 500 ${c} L300 ${c} Q150 ${c} 0 ${c + k} Z`;

const ROOF_TOP: Edge = [148, -72];
const ROOF_EDGE: Edge = [162, -48];
const UPPER_FLOOR: Edge = [194, -12];
const CONCOURSE: Edge = [200, -4];
const LOWER_FLOOR: Edge = [226, 26];
const BOARDS: Edge = [233, 36];
const UPPER_ROWS: Edge[] = [[172, -36], [183, -24]];
const LOWER_ROWS: Edge[] = [[209, 6], [218, 16]];
const MULLIONS = [355, 370, 385, 400, 415, 430, 445];

/**
 * The organizer desk's stadium strip, seen from the pitch: a curved two-storey bowl with a VIP
 * pavilion in the middle, four floodlight towers and the wicket. Light mode is a cloudy day with the
 * lights off; dark mode is a black sky with the lights on. It fades into the page background at the
 * bottom. Decorative only.
 */
export function CricketGroundHero({ height }: { height: number }) {
  const { scheme, colors } = useTheme();
  const p = paints[scheme];
  const night = scheme === 'dark';
  return (
    <View style={[styles.wrap, { height: Number.isFinite(height) && height > 0 ? height : 1 }]} pointerEvents="none"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 800 350" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="deskSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.skyTop} />
            <Stop offset="0.65" stopColor={p.skyBottom} />
          </LinearGradient>
          <LinearGradient id="deskGrass" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.grassFar} />
            <Stop offset="1" stopColor={p.grassNear} />
          </LinearGradient>
          <LinearGradient id="deskPitch" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.pitchFar} />
            <Stop offset="1" stopColor={p.pitchNear} />
          </LinearGradient>
          <RadialGradient id="deskHalo">
            <Stop offset="0" stopColor={GLOW} stopOpacity={0.85} />
            <Stop offset="1" stopColor={GLOW} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="deskBeam" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={GLOW} stopOpacity={0.25} />
            <Stop offset="1" stopColor={GLOW} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="deskFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.7" stopColor={colors.background} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
          </LinearGradient>
        </Defs>

        <Rect width="800" height="350" fill="url(#deskSky)" />
        {night
          ? STARS.map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.4} fill={WHITE} opacity={0.7} />)
          : CLOUDS.map(([x, y, s]) => (
            <G key={`${x}-${y}`}>
              <Ellipse cx={x} cy={y} rx={60 * s} ry={16 * s} fill={p.cloudShade} />
              <Ellipse cx={x - 25 * s} cy={y - 10 * s} rx={34 * s} ry={18 * s} fill={p.cloud} />
              <Ellipse cx={x + 10 * s} cy={y - 18 * s} rx={40 * s} ry={22 * s} fill={p.cloud} />
              <Ellipse cx={x + 42 * s} cy={y - 8 * s} rx={30 * s} ry={15 * s} fill={p.cloud} />
            </G>
          ))}

        {TOWERS.map(([x, y]) => (
          <G key={x}>
            <Path d={`M${x} ${y + 16} L${x} ${y + 90}`} stroke={p.mast} strokeWidth={4} />
            {night ? <Circle cx={x} cy={y + 8} r={46} fill="url(#deskHalo)" /> : null}
            <Rect x={x - 17} y={y} width={34} height={18} rx={2} fill={p.lampHead} />
            {LAMPS.map(([dx, dy]) => <Circle key={`${dx}-${dy}`} cx={x + dx} cy={y + dy} r={2.8} fill={p.lamp} />)}
          </G>
        ))}

        {/* Field first: the bowl's curved front edge overlaps it at the sides. */}
        <Rect y="222" width="800" height="128" fill="url(#deskGrass)" />
        {/* Mown stripes fanning out from the far end. */}
        <Path d="M400 236 L-400 350 L-200 350 Z M400 236 L0 350 L120 350 Z M400 236 L680 350 L800 350 Z M400 236 L1000 350 L1200 350 Z"
          fill={WHITE} opacity={0.1} />
        <Path d="M374 237 L426 237 L680 350 L120 350 Z" fill="url(#deskPitch)" />
        <Path d="M366 241 L434 241" stroke={WHITE} strokeWidth={1.5} opacity={0.8} />

        <Bowl p={p} divider={colors.primary} />
        <VipPavilion p={p} divider={colors.primary} />

        {night ? TOWERS.map(([x, y]) => <Path key={x} d={beam(x, y)} fill="url(#deskBeam)" />) : null}
        <Rect width="800" height="350" fill="url(#deskFade)" />
      </Svg>
    </View>
  );
}

/** Both storeys: roof, upper tier, concourse (in the app's primary colour), lower tier and boundary boards, curved at each end. */
function Bowl({ p, divider }: { p: Paint; divider: string }) {
  return (
    <G>
      <Path d={band(ROOF_TOP, ROOF_EDGE)} fill={p.roof} />
      <Path d={band(ROOF_EDGE, UPPER_FLOOR)} fill={p.tierUpper} />
      {UPPER_ROWS.map((e) => <Path key={e[0]} d={edge(e)} stroke={p.seatRow} strokeWidth={2} opacity={0.55} fill="none" />)}
      <Path d={band(UPPER_FLOOR, CONCOURSE)} fill={divider} />
      <Path d={band(CONCOURSE, LOWER_FLOOR)} fill={p.tierLower} />
      {LOWER_ROWS.map((e) => <Path key={e[0]} d={edge(e)} stroke={p.fascia} strokeWidth={1.5} opacity={0.6} fill="none" />)}
      <Path d={band(LOWER_FLOOR, BOARDS)} fill={p.board} />
    </G>
  );
}

/** The VIP corner on the straight, joining the left and right stands across both storeys. */
function VipPavilion({ p, divider }: { p: Paint; divider: string }) {
  return (
    <G>
      {[350, 450].map((x) => (
        <G key={x}>
          <Path d={`M${x} 136 L${x} 118`} stroke={p.mast} strokeWidth={1.5} />
          <Path d={`M${x} 118 L${x + 12} 122 L${x} 126 Z`} fill={p.seatRow} />
        </G>
      ))}
      <Path d="M322 145 L478 145 L468 135 L332 135 Z" fill={p.roof} />
      <Rect x="335" y="145" width="130" height="32" fill={p.vip} />
      <Rect x="340" y="149" width="120" height="23" fill={p.glass} />
      {MULLIONS.map((x) => <Path key={x} d={`M${x} 149 L${x} 172`} stroke={p.vip} strokeWidth={1.5} />)}
      <Rect x="335" y="177" width="130" height="3" fill={p.seatRow} />
      <Rect x="330" y="180" width="140" height="24" fill={p.vip} />
      <Rect x="336" y="184" width="128" height="11" fill={p.glass} opacity={0.85} />
      <Rect x="330" y="198" width="140" height="4" fill={divider} />
      <Rect x="330" y="145" width="5" height="59" fill={p.roof} />
      <Rect x="465" y="145" width="5" height="59" fill={p.roof} />
    </G>
  );
}

const styles = StyleSheet.create({ wrap: { width: '100%', overflow: 'hidden' } });
