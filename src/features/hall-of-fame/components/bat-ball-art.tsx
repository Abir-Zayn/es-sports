import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { BOARD } from './board-colors';

const HANDLE = 'M441 100L470 0H541L521 99Z';
const FACE = 'M378 134C396 112 420 101 446 99L519 98C540 104 553 124 556 156V250L470 700H40L232 382Z';
const LIT_EDGE = 'M556 250L470 700';
const SPOKES = 'M412 404L506 370M404 393L494 362M288 411L226 399M280 420L216 409M252 478L156 542M264 488L170 549M400 467L484 516M388 477L466 519';
/** The seam: two rows of thick stitches with two of fine ones between them. */
const STITCHES = 'M296 143C379 172 379 350 289 379M342 143C436 176 436 348 340 382';
const FINE_STITCHES = 'M311 139C402 171 402 351 306 383M327 139C419 172 419 351 323 385';
const SPARKS = [
  { width: 3.4, color: BOARD.electric, d: 'M189 291h.1M330 176h.1M191 266h.1M236 393h.1M200 205h.1M274 402h.1M260 439h.1M253 218h.1M367 135h.1M220 207h.1M258 382h.1M220 266h.1M245 380h.1M296 418h.1M163 296h.1M188 260h.1M184 268h.1M208 290h.1M377 135h.1M291 158h.1M219 342h.1M227 348h.1M268 191h.1M299 182h.1M351 145h.1M309 406h.1M324 175h.1M352 184h.1M274 426h.1M275 196h.1M276 404h.1M352 154h.1M267 395h.1M275 393h.1M283 197h.1M208 248h.1M222 405h.1M249 416h.1M263 404h.1M238 375h.1M357 151h.1M174 368h.1M234 380h.1M299 163h.1M195 416h.1M463 559h.1M491 369h.1M166 445h.1M141 471h.1M146 513h.1M490 323h.1M525 350h.1M101 547h.1M50 576h.1M451 419h.1M168 444h.1M195 448h.1M200 431h.1M521 278h.1M504 496h.1M451 617h.1M502 428h.1M535 321h.1M171 469h.1M99 596h.1M528 306h.1M225 399h.1M188 399h.1M148 494h.1M126 410h.1M122 546h.1M110 558h.1M132 467h.1M165 481h.1' },
  { width: 5.5, color: BOARD.core, d: 'M288 181h.1M225 238h.1M207 246h.1M267 412h.1M341 158h.1M249 211h.1M245 202h.1M180 300h.1M263 418h.1M286 417h.1M213 286h.1M237 214h.1M194 224h.1M234 355h.1M204 354h.1M243 370h.1M98 581h.1M159 462h.1M511 329h.1M466 602h.1M481 483h.1M92 567h.1M124 541h.1M494 430h.1M535 336h.1M186 460h.1' },
  { width: 18, color: BOARD.halo, d: 'M313 184h.1M263 387h.1M282 199h.1M233 216h.1M198 343h.1M277 396h.1M499 432h.1M535 306h.1M502 502h.1' },
  { width: 7.5, color: BOARD.core, d: 'M313 184h.1M263 387h.1M282 199h.1M233 216h.1M198 343h.1M277 396h.1M499 432h.1M535 306h.1M502 502h.1' },
];

/** A ball lit along its seam, resting on a bat, with sparks coming off both. The bat fades out so it can stand above other content. */
export function BatBallArt() {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 20 575 640" preserveAspectRatio="xMaxYMid meet" pointerEvents="none">
      <Defs>
        <LinearGradient id="hall-bat" x1="0" y1="60" x2="0" y2="640" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BOARD.bat} />
          <Stop offset="0.6" stopColor={BOARD.bat} stopOpacity={0.85} />
          <Stop offset="1" stopColor={BOARD.bat} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="hall-rim" x1="0" y1="60" x2="0" y2="640" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BOARD.electric} stopOpacity={0.7} />
          <Stop offset="1" stopColor={BOARD.electric} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="hall-edge" x1="0" y1="250" x2="0" y2="650" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BOARD.core} />
          <Stop offset="0.6" stopColor={BOARD.electric} />
          <Stop offset="1" stopColor={BOARD.electric} stopOpacity={0} />
        </LinearGradient>
        <RadialGradient id="hall-ball" cx="270" cy="205" r="190" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BOARD.ball} />
          <Stop offset="1" stopColor={BOARD.ballShade} />
        </RadialGradient>
      </Defs>
      <Path d={HANDLE} fill="url(#hall-bat)" stroke="url(#hall-rim)" strokeWidth={2.5} />
      <Path d={FACE} fill="url(#hall-bat)" stroke="url(#hall-rim)" strokeWidth={2.5} />
      <G fill="none" strokeLinecap="round">
        <Path d={LIT_EDGE} stroke="url(#hall-edge)" strokeWidth={26} strokeOpacity={0.22} />
        <Path d={LIT_EDGE} stroke="url(#hall-edge)" strokeWidth={8} />
        <G rotation={-8} origin="336, 440" stroke={BOARD.electric}>
          <Ellipse cx="336" cy="440" rx="172" ry="88" strokeWidth={2} strokeOpacity={0.25} />
          <Ellipse cx="336" cy="440" rx="140" ry="70" strokeWidth={2} strokeOpacity={0.4} />
          <Ellipse cx="336" cy="440" rx="104" ry="51" stroke={BOARD.glow} strokeWidth={24} strokeOpacity={0.22} />
          <Ellipse cx="336" cy="440" rx="104" ry="51" strokeWidth={4} />
          <Ellipse cx="336" cy="440" rx="92" ry="44" stroke={BOARD.core} strokeWidth={4} />
          <Ellipse cx="336" cy="440" rx="58" ry="28" stroke={BOARD.core} strokeWidth={13} strokeLinecap="butt" strokeDasharray={[56, 14]} />
          <Ellipse cx="336" cy="440" rx="22" ry="11" fill={BOARD.core} stroke="none" />
        </G>
        <Path d={SPOKES} stroke={BOARD.electric} strokeWidth={5} strokeOpacity={0.8} />
      </G>
      {/* Scaled about the point where it rests on the bat. */}
      <G scale={0.7} origin="319, 390">
        <Circle cx="319" cy="262" r="128" fill="url(#hall-ball)" stroke={BOARD.electric} strokeOpacity={0.9} strokeWidth={3} />
        <G fill="none">
          <Path d={STITCHES} stroke={BOARD.glow} strokeWidth={28} strokeOpacity={0.2} strokeLinecap="round" />
          <Path d={STITCHES} stroke={BOARD.glow} strokeWidth={16} strokeOpacity={0.45} strokeLinecap="round" />
          <Path d={STITCHES} stroke={BOARD.core} strokeWidth={9} strokeDasharray={[7, 3.5]} />
          <Path d={FINE_STITCHES} stroke={BOARD.core} strokeWidth={4.5} strokeDasharray={[8, 7]} />
        </G>
      </G>
      {SPARKS.map(({ width, color, d }) => <Path key={width} d={d} stroke={color} strokeWidth={width} strokeLinecap="round" />)}
    </Svg>
  );
}
