import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { APP_LOGO_COMPONENT as AppLogoMark, APP_NAME } from '../config/appConfig';
import type { TranslationSchema } from '../i18n';
import type { ThemeTokens } from '../types';

interface SplashScreenProps {
  theme: ThemeTokens;
  t: TranslationSchema;
}

export const SplashScreen: React.FC<SplashScreenProps> = React.memo(({ theme, t }) => {
  const pulse = useSharedValue(1);
  const ringOpacity = useSharedValue(0.35);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 680, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 680, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    ringOpacity.value = withRepeat(
      withSequence(
        withTiming(0.75, { duration: 680, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.25, { duration: 680, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [pulse, ringOpacity]);

  const logoAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const ringAnimStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: 1 + (pulse.value - 1) * 1.8 }],
  }));

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.center}>
        <View style={styles.logoWrap}>
          <Animated.View
            style={[
              styles.ring,
              { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
              ringAnimStyle,
            ]}
          />
          <Animated.View style={logoAnimStyle}>
            <AppLogoMark size={78} />
          </Animated.View>
        </View>

        <Text style={[styles.title, { color: theme.colors.text }]}>{APP_NAME}</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
          {t.common.appTagline}
        </Text>
      </View>

      <View
        style={[
          styles.badge,
          { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primary },
        ]}>
        <View style={[styles.dot, { backgroundColor: theme.colors.primary }]} />
        <Text style={[styles.badgeText, { color: theme.colors.accent }]}>
          {t.common.offlineBadge}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 64,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  ring: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 32,
    borderWidth: 1.5,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
});
