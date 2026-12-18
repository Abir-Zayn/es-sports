import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Line, LinearGradient, Stop } from 'react-native-svg';

import { Button, Text } from '@/components/ui';
import { countLabel } from '@/features/match/utils/live-view';
import { formatDate, useTranslation } from '@/i18n';
import { resolveTone } from '@/lib/avatar-tone';
import { dp, fontWeight, radius, sizes, sp, spacing } from '@/theme';

import { MatchIntroHud } from './components/match-intro/match-intro-hud';
import { StadiumBackdrop } from './components/match-intro/stadium-backdrop';
import { TeamFlagBanner } from './components/match-intro/team-flag-banner';
import { FRIENDLY_REF_PREFIX } from './data/match-rows';
import { daysLabel } from './result/standing';
import { useScorer } from './scorer-provider';
import { useScorerRoutes } from './use-scorer-routes';

/**
 * Full-screen stadium & floodlight broadcast graphic shown right when a Friendly, Test,
 * or Tournament match starts before entering the scoring pad.
 */
export function MatchStartIntroScreen() {
  const { setup, fixtureRef } = useScorer();
  const routes = useScorerRoutes();
  const insets = useSafeAreaInsets();
  const { t, locale } = useTranslation();
  const reduceMotion = useReducedMotion();

  const teamA = setup.teams.KK.team;
  const teamB = setup.teams.CS.team;
  const toneA = resolveTone(teamA.tone, teamA.short || teamA.name);
  const toneB = resolveTone(teamB.tone, teamB.short || teamB.name);

  const isTest = Boolean(setup.matchDays);
  const isTournament = fixtureRef.startsWith('tournament-') || Boolean(setup.tournamentName);
  const isFriendly = !isTest && !isTournament && (setup.preset || fixtureRef.startsWith(FRIENDLY_REF_PREFIX));

  const badgeLabel = isFriendly
    ? t('scoring.intro.friendlyMatch')
    : isTest
      ? t('scoring.intro.testMatch')
      : setup.tournamentName || t('scoring.intro.tournamentMatch');

  const stageLabel = isTournament && setup.title ? setup.title : null;

  const parsedDate = setup.startedAt ? new Date(setup.startedAt) : new Date();
  const matchDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const dateLabel = formatDate(matchDate, 'd MMM yyyy', locale);

  const locationLabel = setup.venue?.trim() || null;

  const oversLabel = setup.matchDays
    ? t('testMatch.format', {
      daysText: daysLabel(setup.matchDays, locale),
      oversText: countLabel(setup.oversLimit, 'over', locale),
    })
    : countLabel(setup.oversLimit, 'over', locale);

  const enterFade = reduceMotion ? undefined : FadeIn.duration(420);
  const enterLeft = reduceMotion ? undefined : FadeInLeft.duration(520).delay(80);
  const enterRight = reduceMotion ? undefined : FadeInRight.duration(520).delay(80);
  const enterVs = reduceMotion ? undefined : ZoomIn.duration(420).delay(220);
  const enterHud = reduceMotion ? undefined : FadeInDown.duration(500).delay(280);
  const enterCta = reduceMotion ? undefined : FadeInDown.duration(460).delay(420);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <StadiumBackdrop toneA={toneA} toneB={toneB} />

      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + spacing.xl,
            paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm,
          },
        ]}
      >
        {/* Top match-type broadcast pill */}
        <Animated.View entering={enterFade} style={styles.badgeWrap}>
          <View style={styles.badge}>
            <Text style={styles.badgeText} numberOfLines={1}>
              {badgeLabel}
            </Text>
          </View>
        </Animated.View>

        {/* Facing team flags / profile images + glowing VS slash */}
        <View style={styles.matchupRow}>
          <Animated.View entering={enterLeft} style={styles.flagSlot}>
            <TeamFlagBanner team={teamA} side="left" />
          </Animated.View>

          <Animated.View entering={enterVs} style={styles.vsColumn}>
            <Svg width={dp(44)} height={dp(116)} viewBox="0 0 44 116" pointerEvents="none" style={styles.vsSlash}>
              <Defs>
                <LinearGradient id="slashGrad" x1="1" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                  <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.95" />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Line x1="36" y1="4" x2="8" y2="112" stroke="url(#slashGrad)" strokeWidth="2" />
            </Svg>
            <View style={styles.vsBadge}>
              <Text style={styles.vsText}>{t('scoring.intro.vs')}</Text>
            </View>
          </Animated.View>

          <Animated.View entering={enterRight} style={styles.flagSlot}>
            <TeamFlagBanner team={teamB} side="right" />
          </Animated.View>
        </View>

        {/* Geometric broadcast HUD */}
        <Animated.View entering={enterHud} style={styles.hudWrap}>
          <MatchIntroHud
            teamAName={teamA.name}
            teamBName={teamB.name}
            toneA={toneA}
            toneB={toneB}
            dateLabel={dateLabel}
            locationLabel={locationLabel}
            oversLabel={oversLabel}
            stageLabel={stageLabel}
          />
        </Animated.View>

        {/* Spacer lets the illuminated stadium bowl & floodlights breathe below the HUD */}
        <View style={styles.stadiumSpacer} />

        {/* Continue into scoring */}
        <Animated.View entering={enterCta} style={styles.ctaWrap}>
          <Button label={t('scoring.intro.startScoring')} onPress={() => routes.replace('pad')} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#050B18',
  },
  content: {
    flex: 1,
    paddingHorizontal: sizes.gutter,
    alignItems: 'center',
  },
  badgeWrap: {
    marginBottom: spacing.lg,
  },
  badge: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + dp(2),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(9, 19, 40, 0.72)',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: sp(12),
    lineHeight: sp(16),
    fontWeight: fontWeight.heading,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  matchupRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xl,
  },
  flagSlot: {
    flex: 1,
    alignItems: 'center',
  },
  vsColumn: {
    width: dp(48),
    height: dp(116),
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsSlash: {
    position: 'absolute',
  },
  vsBadge: {
    paddingHorizontal: dp(6),
    paddingVertical: dp(4),
    borderRadius: radius.sm,
    backgroundColor: 'rgba(8, 17, 36, 0.78)',
  },
  vsText: {
    color: '#FFFFFF',
    fontSize: sp(24),
    lineHeight: sp(28),
    fontWeight: fontWeight.heading,
    letterSpacing: 1.2,
  },
  hudWrap: {
    width: '100%',
  },
  stadiumSpacer: {
    flex: 1,
    minHeight: dp(72),
  },
  ctaWrap: {
    width: '100%',
  },
});
