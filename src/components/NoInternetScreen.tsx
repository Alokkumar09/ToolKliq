import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { APP_LOGO_COMPONENT as AppLogoMark, APP_NAME } from '../config/appConfig';
import { formatText, type TranslationSchema } from '../i18n';
import type { ThemeTokens } from '../types';

interface NoInternetScreenProps {
  theme: ThemeTokens;
  t: TranslationSchema;
  checking: boolean;
  onRetry: () => void;
}

export const NoInternetScreen: React.FC<NoInternetScreenProps> = React.memo(
  ({ theme, t, checking, onRetry }) => {
    const insets = useSafeAreaInsets();
    const isDark = theme.mode === 'dark';

    const bob = useSharedValue(0);
    const pulse1 = useSharedValue(0);
    const pulse2 = useSharedValue(0);
    const slashShake = useSharedValue(0);

    useEffect(() => {
      bob.value = withRepeat(
        withSequence(
          withTiming(-8, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
          withTiming(8, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
      pulse1.value = withRepeat(
        withTiming(1, { duration: 2200, easing: Easing.out(Easing.cubic) }),
        -1,
        false,
      );
      const timer = setTimeout(() => {
        pulse2.value = withRepeat(
          withTiming(1, { duration: 2200, easing: Easing.out(Easing.cubic) }),
          -1,
          false,
        );
      }, 950);
      slashShake.value = withRepeat(
        withSequence(
          withTiming(-1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
      return () => clearTimeout(timer);
    }, [bob, pulse1, pulse2, slashShake]);

    const floatStyle = useAnimatedStyle(() => ({
      transform: [{ translateY: bob.value }],
    }));

    const ring1Style = useAnimatedStyle(() => ({
      opacity: (1 - pulse1.value) * 0.45,
      transform: [{ scale: 0.72 + pulse1.value * 0.65 }],
    }));

    const ring2Style = useAnimatedStyle(() => ({
      opacity: (1 - pulse2.value) * 0.35,
      transform: [{ scale: 0.72 + pulse2.value * 0.65 }],
    }));

    const badgeStyle = useAnimatedStyle(() => ({
      transform: [{ rotate: `${slashShake.value * 6}deg` }, { translateY: -bob.value * 0.35 }],
    }));

    const palette = useMemo(
      () => ({
        screenBg: { backgroundColor: isDark ? theme.colors.background : '#F4FBF8' },
        title: { color: isDark ? theme.colors.text : '#0F2925' },
        body: { color: isDark ? theme.colors.textSecondary : '#4B6B65' },
        hint: { color: isDark ? theme.colors.textMuted : '#6B8A84' },
        ringColor: { borderColor: isDark ? '#F87171' : '#EF4444' },
        ctaBg: { backgroundColor: isDark ? theme.colors.primary : '#047857' },
        blobColor: isDark ? '#0B3B31' : '#D5F0E8',
        blobBack: isDark ? '#1F2937' : '#FEE2E2',
        cardStroke: isDark ? '#334155' : '#1E3A36',
      }),
      [
        isDark,
        theme.colors.background,
        theme.colors.primary,
        theme.colors.text,
        theme.colors.textMuted,
        theme.colors.textSecondary,
      ],
    );

    return (
      <View
        style={[
          styles.container,
          palette.screenBg,
          {
            paddingTop: Math.max(20, insets.top + 12),
            paddingBottom: Math.max(28, insets.bottom + 20),
          },
        ]}>
        <Svg
          pointerEvents="none"
          width={240}
          height={210}
          viewBox="0 0 240 210"
          style={styles.cornerBlob}>
          <Path
            d="M0 0h240v198c-38 8-76-4-102-36-22-27-31-62-66-76C34 71 10 42 0 0Z"
            fill={palette.blobColor}
            opacity={isDark ? 0.6 : 0.9}
          />
        </Svg>

        <View style={styles.topBrand}>
          <AppLogoMark
            size={36}
            showWordmark
            textColor={palette.title.color}
            mutedColor={palette.hint.color}
          />
        </View>

        <View style={styles.center}>
          <View style={styles.artWrap}>
            <Animated.View style={[styles.pulseRing, palette.ringColor, ring1Style]} />
            <Animated.View style={[styles.pulseRing, palette.ringColor, ring2Style]} />

            <Svg width={250} height={220} viewBox="0 0 250 220" style={styles.blobBg}>
              <Path
                d="M54 36c46-24 128-14 154 34 26 46 12 106-36 128-48 22-122 14-148-34C-2 118 8 60 54 36Z"
                fill={palette.blobBack}
                opacity={isDark ? 0.48 : 0.8}
              />
              <Circle cx="36" cy="64" r="6" fill="#FBBF24" opacity={0.85} />
              <Circle cx="216" cy="158" r="5.5" fill="#10B981" opacity={0.75} />
              <Circle cx="206" cy="48" r="4.5" fill="#F87171" opacity={0.85} />
            </Svg>

            <Animated.View style={floatStyle}>
              <Svg width={156} height={156} viewBox="0 0 156 156" fill="none">
                <Defs>
                  <LinearGradient id="ni_card" x1="20" y1="20" x2="136" y2="136" gradientUnits="userSpaceOnUse">
                    <Stop offset="0" stopColor={isDark ? '#1E293B' : '#FFFFFF'} />
                    <Stop offset="1" stopColor={isDark ? '#0F172A' : '#F8FAFC'} />
                  </LinearGradient>
                </Defs>
                <Rect
                  x="22"
                  y="24"
                  width="112"
                  height="112"
                  rx="28"
                  fill="url(#ni_card)"
                  stroke={palette.cardStroke}
                  strokeWidth="4"
                />
                {/* Crisp Wi-Fi arcs */}
                <Path
                  d="M42 74c20-20 52-20 72 0"
                  stroke={isDark ? '#475569' : '#94A3B8'}
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <Path
                  d="M55 89c13-13 33-13 46 0"
                  stroke={isDark ? '#64748B' : '#64748B'}
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <Path
                  d="M68 104c6-6 14-6 20 0"
                  stroke={isDark ? '#94A3B8' : '#475569'}
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <Circle cx="78" cy="116" r="5.5" fill={isDark ? '#CBD5E1' : '#1E3A36'} />
                {/* Diagonal disconnect slash */}
                <Path
                  d="M44 46l68 68"
                  stroke="#EF4444"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
              </Svg>
            </Animated.View>

            {/* Floating alert badge */}
            <Animated.View style={[styles.alertBadge, badgeStyle]}>
              <Svg width={48} height={48} viewBox="0 0 48 48" fill="none">
                <Circle cx="24" cy="24" r="20" fill="#EF4444" stroke="#FFFFFF" strokeWidth="3" />
                <Path d="M24 14v12" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" />
                <Circle cx="24" cy="32.5" r="2.5" fill="#FFFFFF" />
              </Svg>
            </Animated.View>
          </View>

          <Text style={[styles.title, palette.title]}>{t.noInternet.title}</Text>
          <Text style={[styles.body, palette.body]}>
            {formatText(t.noInternet.body, { appName: APP_NAME })}
          </Text>
        </View>

        <View style={styles.footer}>
          <Pressable
            onPress={onRetry}
            disabled={checking}
            style={({ pressed }) => [
              styles.retryBtn,
              palette.ctaBg,
              {
                opacity: checking ? 0.8 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}>
            {checking ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.retryText}>{t.noInternet.retryBtn}</Text>
            )}
          </Pressable>
          <Text style={[styles.autoHint, palette.hint]}>{t.noInternet.autoHint}</Text>
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    overflow: 'hidden',
  },
  cornerBlob: {
    position: 'absolute',
    top: -10,
    right: -12,
  },
  topBrand: {
    zIndex: 2,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artWrap: {
    width: 250,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  blobBg: {
    position: 'absolute',
  },
  pulseRing: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 2.5,
  },
  alertBadge: {
    position: 'absolute',
    top: 22,
    right: 34,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 8,
  },
  footer: {
    gap: 12,
    alignItems: 'center',
  },
  retryBtn: {
    width: '100%',
    height: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#047857',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  autoHint: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
});
