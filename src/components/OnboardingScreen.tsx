import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { LanguagePickerModal } from './LanguagePickerModal';
import { APP_LOGO_COMPONENT as AppLogoMark, APP_NAME } from '../config/appConfig';
import { useApp } from '../hooks/useApp';
import { formatText, getLanguageMeta } from '../i18n';
import type { ThemeTokens } from '../types';

interface OnboardingScreenProps {
  theme: ThemeTokens;
  onComplete: () => void;
}

interface SlideData {
  key: 'offline' | 'presets' | 'share';
  title: string;
  body: string;
}

/* Soft organic corner wave (top-right, matching clean Kharchwise style) */
const TopCornerBlob = React.memo<{ isDark: boolean }>(({ isDark }) => (
  <Svg
    pointerEvents="none"
    width={240}
    height={210}
    viewBox="0 0 240 210"
    style={styles.cornerBlob}>
    <Path
      d="M0 0h240v198c-38 8-76-4-102-36-22-27-31-62-66-76C34 71 10 42 0 0Z"
      fill={isDark ? '#0B3B31' : '#D5F0E8'}
      opacity={isDark ? 0.65 : 0.9}
    />
  </Svg>
));

/* Slide 1: Safe & Private (tilted phone + shield + floating satellites) */
const OfflineIllustration = React.memo<{
  theme: ThemeTokens;
  floatA: SharedValue<number>;
  floatB: SharedValue<number>;
}>(({ theme, floatA, floatB }) => {
  const isDark = theme.mode === 'dark';
  const mainStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatA.value * 7 }],
  }));
  const satLeftStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -floatB.value * 8 }, { rotate: `${-12 + floatB.value * 4}deg` }],
  }));
  const satRightStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatB.value * 7 }, { rotate: `${10 - floatB.value * 3}deg` }],
  }));
  const satBottomStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -floatA.value * 6 }, { scale: 1 + floatA.value * 0.04 }],
  }));

  return (
    <View style={styles.sceneWrap}>
      {/* Soft organic backdrop blob */}
      <Svg width={270} height={240} viewBox="0 0 270 240" style={styles.sceneBg}>
        <Path
          d="M68 38c46-24 128-14 156 34 26 44 10 112-38 136-50 24-126 12-154-36C6 126 22 62 68 38Z"
          fill={isDark ? '#0F3630' : '#DCF3EC'}
        />
        <Path
          d="M28 158c-8-18-6-42 2-62"
          stroke={isDark ? '#2DD4BF' : '#7BCBB8'}
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
          opacity={0.7}
        />
        <Path
          d="M222 60c14 16 22 38 20 62"
          stroke={isDark ? '#2DD4BF' : '#7BCBB8'}
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
          opacity={0.65}
        />
        <Circle cx="36" cy="118" r="5" fill="#F87171" opacity={0.85} />
        <Circle cx="232" cy="50" r="4" fill="#10B981" opacity={0.75} />
        <Circle cx="86" cy="30" r="6" fill={isDark ? '#145349' : '#B6E6D8'} />
        <Circle cx="204" cy="208" r="6.5" fill="#14B8A6" opacity={0.8} />
      </Svg>

      {/* Main tilted phone with emerald checkmark shield */}
      <Animated.View style={[styles.centerObject, mainStyle]}>
        <Svg width={156} height={192} viewBox="0 0 156 192" fill="none">
          <Defs>
            <LinearGradient id="ob1_phone" x1="20" y1="10" x2="136" y2="182" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={isDark ? '#1E293B' : '#FFFFFF'} />
              <Stop offset="1" stopColor={isDark ? '#0F172A' : '#F1F5F9'} />
            </LinearGradient>
            <LinearGradient id="ob1_shield" x1="48" y1="54" x2="108" y2="128" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#10B981" />
              <Stop offset="1" stopColor="#047857" />
            </LinearGradient>
          </Defs>
          <Rect
            x="24"
            y="10"
            width="108"
            height="172"
            rx="22"
            fill="url(#ob1_phone)"
            stroke={isDark ? '#334155' : '#1E3A36'}
            strokeWidth="4.5"
            transform="rotate(6 78 96)"
          />
          <Rect
            x="56"
            y="18"
            width="42"
            height="7"
            rx="3.5"
            fill={isDark ? '#475569' : '#1E3A36'}
            transform="rotate(6 78 96)"
          />
          {/* Shield inside screen */}
          <Path
            d="M78 52l30 12v22c0 19-13 35-30 42-17-7-30-23-30-42V64l30-12Z"
            fill="url(#ob1_shield)"
            transform="rotate(6 78 96)"
          />
          <Path
            d="M64 89l10 10 20-21"
            stroke="#FFFFFF"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="rotate(6 78 96)"
          />
          {/* Subtle UI lines below shield */}
          <Rect
            x="48"
            y="140"
            width="58"
            height="7"
            rx="3.5"
            fill={isDark ? '#334155' : '#CBE5DE'}
            transform="rotate(6 78 96)"
          />
          <Rect
            x="56"
            y="153"
            width="42"
            height="6"
            rx="3"
            fill={isDark ? '#1E293B' : '#DCEFE9'}
            transform="rotate(6 78 96)"
          />
        </Svg>
      </Animated.View>

      {/* Floating PDF badge (top-left) */}
      <Animated.View style={[styles.satTopLeft, satLeftStyle]}>
        <Svg width={56} height={60} viewBox="0 0 56 60" fill="none">
          <Rect x="6" y="4" width="42" height="50" rx="8" fill="#FEE2E2" stroke="#F87171" strokeWidth="2.5" />
          <Rect x="13" y="16" width="22" height="4" rx="2" fill="#EF4444" opacity={0.8} />
          <Rect x="13" y="25" width="28" height="4" rx="2" fill="#F87171" opacity={0.5} />
          <Rect x="13" y="34" width="20" height="4" rx="2" fill="#F87171" opacity={0.4} />
          <SvgText x="27" y="48" fill="#DC2626" fontSize="9.5" fontWeight="900" textAnchor="middle">PDF</SvgText>
        </Svg>
      </Animated.View>

      {/* Floating Lock badge (right) */}
      <Animated.View style={[styles.satRight, satRightStyle]}>
        <Svg width={52} height={52} viewBox="0 0 52 52" fill="none">
          <Circle cx="26" cy="26" r="22" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.5" />
          <Path d="M19 24v-4a7 7 0 0 1 14 0v4" stroke="#D97706" strokeWidth="3.2" strokeLinecap="round" />
          <Rect x="15" y="24" width="22" height="16" rx="4" fill="#F59E0B" />
          <Circle cx="26" cy="31.5" r="2.4" fill="#FFFFFF" />
        </Svg>
      </Animated.View>

      {/* Floating Airplane/Offline pill (bottom-right) */}
      <Animated.View style={[styles.satBottomRight, satBottomStyle]}>
        <Svg width={50} height={50} viewBox="0 0 50 50" fill="none">
          <Circle cx="25" cy="25" r="21" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="2.4" />
          <Path
            d="M25 13l3 9h8l-6.5 4.5 2.5 8.5L25 30l-7 5 2.5-8.5L14 22h8l3-9Z"
            fill="#2563EB"
            opacity={0.18}
          />
          <Path
            d="M15 26l19-9-5 19-4-6-10-4Z"
            fill="#2563EB"
          />
        </Svg>
      </Animated.View>
    </View>
  );
});

/* Slide 2: Exact Exam Sizes (crisp photo frame + floating scissors & KB badge) */
const PresetsIllustration = React.memo<{
  theme: ThemeTokens;
  floatA: SharedValue<number>;
  floatB: SharedValue<number>;
}>(({ theme, floatA, floatB }) => {
  const isDark = theme.mode === 'dark';
  const mainStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatA.value * 7 }],
  }));
  const badgeTopStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -floatB.value * 9 }, { rotate: `${-6 + floatB.value * 3}deg` }],
  }));
  const badgeRightStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatB.value * 7 }, { rotate: `${8 - floatB.value * 3}deg` }],
  }));
  const badgeLeftStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatA.value * -6 }, { rotate: `${-10 + floatA.value * 3}deg` }],
  }));

  return (
    <View style={styles.sceneWrap}>
      <Svg width={270} height={240} viewBox="0 0 270 240" style={styles.sceneBg}>
        <Path
          d="M52 46c44-28 134-18 164 28 28 42 18 106-30 134-48 28-124 22-154-26-30-46-24-108 20-136Z"
          fill={isDark ? '#0F3630' : '#DCF3EC'}
        />
        <Circle cx="44" cy="70" r="6" fill="#FDE047" opacity={0.9} />
        <Circle cx="230" cy="176" r="5" fill="#F87171" opacity={0.85} />
        <Circle cx="218" cy="60" r="7" fill={isDark ? '#145349' : '#B6E6D8'} />
        <Path
          d="M230 90c12 18 14 42 4 64"
          stroke={isDark ? '#2DD4BF' : '#7BCBB8'}
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
          opacity={0.7}
        />
        <Path
          d="M36 168c-8-14-10-32-6-50"
          stroke={isDark ? '#2DD4BF' : '#7BCBB8'}
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
          opacity={0.65}
        />
      </Svg>

      {/* Main portrait photo card + white Name/Date strip */}
      <Animated.View style={[styles.centerObject, mainStyle]}>
        <Svg width={156} height={184} viewBox="0 0 156 184" fill="none">
          <Defs>
            <LinearGradient id="ob2_sky" x1="28" y1="22" x2="128" y2="124" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#60A5FA" />
              <Stop offset="1" stopColor="#38BDF8" />
            </LinearGradient>
          </Defs>
          <Rect
            x="22"
            y="14"
            width="112"
            height="156"
            rx="18"
            fill={isDark ? '#1E293B' : '#FFFFFF'}
            stroke={isDark ? '#334155' : '#1E3A36'}
            strokeWidth="4"
            transform="rotate(-3 78 92)"
          />
          <Rect
            x="32"
            y="24"
            width="92"
            height="102"
            rx="12"
            fill="url(#ob2_sky)"
            transform="rotate(-3 78 92)"
          />
          {/* Simple crisp avatar */}
          <Circle cx="78" cy="64" r="20" fill="#FFFFFF" opacity={0.95} transform="rotate(-3 78 92)" />
          <Path
            d="M46 122c6-20 19-30 32-30s26 10 32 30"
            fill="#FFFFFF"
            opacity={0.95}
            transform="rotate(-3 78 92)"
          />
          {/* White Name & DOP strip */}
          <Rect
            x="40"
            y="136"
            width="76"
            height="8"
            rx="4"
            fill={isDark ? '#94A3B8' : '#1E3A36'}
            opacity={0.8}
            transform="rotate(-3 78 92)"
          />
          <Rect
            x="50"
            y="150"
            width="56"
            height="6"
            rx="3"
            fill={isDark ? '#475569' : '#94A3B8'}
            opacity={0.75}
            transform="rotate(-3 78 92)"
          />
        </Svg>
      </Animated.View>

      {/* Floating KB badge (top-right) */}
      <Animated.View style={[styles.satTopRight, badgeTopStyle]}>
        <Svg width={78} height={38} viewBox="0 0 78 38" fill="none">
          <Rect x="2" y="2" width="74" height="34" rx="17" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.5" />
          <SvgText x="39" y="23.5" fill="#FFFFFF" fontSize="12" fontWeight="900" textAnchor="middle">20–50 KB</SvgText>
        </Svg>
      </Animated.View>

      {/* Floating Scissors (left) */}
      <Animated.View style={[styles.satLeftMid, badgeLeftStyle]}>
        <Svg width={54} height={54} viewBox="0 0 54 54" fill="none">
          <Circle cx="27" cy="27" r="23" fill="#EEF2FF" stroke="#6366F1" strokeWidth="2.4" />
          <Path d="M22 30l12-16M25 32l14-10" stroke="#4F46E5" strokeWidth="3.2" strokeLinecap="round" />
          <Circle cx="19" cy="34" r="5" stroke="#6366F1" strokeWidth="2.8" fill="#FFFFFF" />
          <Circle cx="28" cy="38" r="5" stroke="#818CF8" strokeWidth="2.8" fill="#FFFFFF" />
        </Svg>
      </Animated.View>

      {/* Floating Check/Signature badge (bottom-right) */}
      <Animated.View style={[styles.satBottomRight, badgeRightStyle]}>
        <Svg width={58} height={46} viewBox="0 0 58 46" fill="none">
          <Rect x="3" y="5" width="52" height="36" rx="9" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.4" />
          <Path
            d="M11 27c4-9 8-12 10-12 3 0 2 11 5 11 3 0 5-6 8-6 2 0 3 5 6 5 2 0 4-1 7-4"
            stroke="#B45309"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
});

/* Slide 3: Save, Share & Languages (stacked sheets + rising emerald arrow + ZIP/Globe/Share) */
const ShareIllustration = React.memo<{
  theme: ThemeTokens;
  floatA: SharedValue<number>;
  floatB: SharedValue<number>;
}>(({ theme, floatA, floatB }) => {
  const isDark = theme.mode === 'dark';
  const mainStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatA.value * 7 }],
  }));
  const zipStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -floatB.value * 8 }, { rotate: `${-10 + floatB.value * 4}deg` }],
  }));
  const globeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatB.value * 6 }, { rotate: `${8 - floatB.value * 3}deg` }],
  }));
  const shareStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -floatA.value * 6 }, { scale: 1 + floatA.value * 0.05 }],
  }));

  return (
    <View style={styles.sceneWrap}>
      <Svg width={270} height={240} viewBox="0 0 270 240" style={styles.sceneBg}>
        <Path
          d="M58 34c48-22 134-10 162 38 26 46 14 114-36 140-50 26-128 16-156-34C2 128 12 56 58 34Z"
          fill={isDark ? '#0F3630' : '#DCF3EC'}
        />
        <Circle cx="36" cy="148" r="5" fill="#F87171" opacity={0.85} />
        <Circle cx="236" cy="108" r="7" fill="#FDBA74" opacity={0.85} />
        <Circle cx="76" cy="204" r="6" fill={isDark ? '#145349' : '#B6E6D8'} />
        <Path
          d="M192 26c16 8 28 22 36 40"
          stroke={isDark ? '#2DD4BF' : '#7BCBB8'}
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
          opacity={0.7}
        />
      </Svg>

      {/* Main stacked card with bright rising emerald arrow */}
      <Animated.View style={[styles.centerObject, mainStyle]}>
        <Svg width={186} height={158} viewBox="0 0 186 158" fill="none">
          <Defs>
            <LinearGradient id="ob3_card" x1="20" y1="20" x2="166" y2="140" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={isDark ? '#1E293B' : '#FFFFFF'} />
              <Stop offset="1" stopColor={isDark ? '#0F172A' : '#F1F5F9'} />
            </LinearGradient>
            <LinearGradient id="ob3_arrow" x1="50" y1="110" x2="138" y2="48" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#10B981" />
              <Stop offset="1" stopColor="#F59E0B" />
            </LinearGradient>
          </Defs>
          <Rect
            x="22"
            y="22"
            width="142"
            height="112"
            rx="18"
            fill="url(#ob3_card)"
            stroke={isDark ? '#334155' : '#1E3A36'}
            strokeWidth="4"
            transform="rotate(-5 93 78)"
          />
          <Rect
            x="40"
            y="42"
            width="42"
            height="7"
            rx="3.5"
            fill={isDark ? '#475569' : '#CBD5E1'}
            transform="rotate(-5 93 78)"
          />
          <Rect
            x="40"
            y="55"
            width="30"
            height="6"
            rx="3"
            fill={isDark ? '#334155' : '#E2E8F0'}
            transform="rotate(-5 93 78)"
          />
          {/* Mini colorful bars */}
          <Rect x="108" y="96" width="12" height="22" rx="3" fill="#FB7185" transform="rotate(-5 93 78)" />
          <Rect x="125" y="84" width="12" height="34" rx="3" fill="#FBBF24" transform="rotate(-5 93 78)" />
          <Rect x="142" y="72" width="12" height="46" rx="3" fill="#38BDF8" transform="rotate(-5 93 78)" />
          {/* Rising progress/save arrow */}
          <Path
            d="M44 106L74 80l20 14 38-36"
            stroke="url(#ob3_arrow)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="rotate(-5 93 78)"
          />
          <Path
            d="M114 56h20v20"
            stroke="#F59E0B"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="rotate(-5 93 78)"
          />
        </Svg>
      </Animated.View>

      {/* Floating ZIP pill (top-left) */}
      <Animated.View style={[styles.satTopLeft, zipStyle]}>
        <Svg width={64} height={42} viewBox="0 0 64 42" fill="none">
          <Rect x="2" y="3" width="60" height="36" rx="10" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.4" />
          <SvgText x="32" y="26" fill="#FFFFFF" fontSize="14" fontWeight="900" textAnchor="middle">ZIP</SvgText>
        </Svg>
      </Animated.View>

      {/* Floating Language Globe badge (top-right) */}
      <Animated.View style={[styles.satTopRight, globeStyle]}>
        <Svg width={56} height={56} viewBox="0 0 56 56" fill="none">
          <Circle cx="28" cy="28" r="24" fill="#EEF2FF" stroke="#6366F1" strokeWidth="2.4" />
          <Circle cx="28" cy="28" r="14" stroke="#4F46E5" strokeWidth="2.4" />
          <Path d="M14 28h28M28 14c5 4 7 9 7 14s-2 10-7 14c-5-4-7-9-7-14s2-10 7-14Z" stroke="#4F46E5" strokeWidth="2" />
        </Svg>
      </Animated.View>

      {/* Floating Save/Share badge (bottom-right) */}
      <Animated.View style={[styles.satBottomRight, shareStyle]}>
        <Svg width={54} height={54} viewBox="0 0 54 54" fill="none">
          <Circle cx="27" cy="27" r="23" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.5" />
          <Path
            d="M27 16v16m0 0-7-7m7 7 7-7M17 37h20"
            stroke="#FFFFFF"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
});

/* Individual animated page with scroll-driven parallax & fade */
const OnboardingPage = React.memo<{
  slide: SlideData;
  idx: number;
  screenWidth: number;
  scrollX: SharedValue<number>;
  floatA: SharedValue<number>;
  floatB: SharedValue<number>;
  theme: ThemeTokens;
}>(({ slide, idx, screenWidth, scrollX, floatA, floatB, theme }) => {
  const artAnimStyle = useAnimatedStyle(() => {
    const input = [(idx - 1) * screenWidth, idx * screenWidth, (idx + 1) * screenWidth];
    return {
      opacity: interpolate(scrollX.value, input, [0.25, 1, 0.25], Extrapolation.CLAMP),
      transform: [
        { scale: interpolate(scrollX.value, input, [0.82, 1, 0.82], Extrapolation.CLAMP) },
        { translateX: interpolate(scrollX.value, input, [44, 0, -44], Extrapolation.CLAMP) },
      ],
    };
  });

  const textAnimStyle = useAnimatedStyle(() => {
    const input = [(idx - 1) * screenWidth, idx * screenWidth, (idx + 1) * screenWidth];
    return {
      opacity: interpolate(scrollX.value, input, [0.2, 1, 0.2], Extrapolation.CLAMP),
      transform: [
        { translateX: interpolate(scrollX.value, input, [28, 0, -28], Extrapolation.CLAMP) },
      ],
    };
  });

  return (
    <View style={[styles.page, { width: screenWidth }]}>
      <Animated.View style={[styles.artArea, artAnimStyle]}>
        {slide.key === 'offline' ? (
          <OfflineIllustration theme={theme} floatA={floatA} floatB={floatB} />
        ) : slide.key === 'presets' ? (
          <PresetsIllustration theme={theme} floatA={floatA} floatB={floatB} />
        ) : (
          <ShareIllustration theme={theme} floatA={floatA} floatB={floatB} />
        )}
      </Animated.View>

      <Animated.View style={[styles.textArea, textAnimStyle]}>
        <Text style={[styles.title, { color: theme.colors.text }]}>{slide.title}</Text>
        <Text style={[styles.body, { color: theme.colors.textSecondary }]}>{slide.body}</Text>
      </Animated.View>
    </View>
  );
});

/* Morphing pill dot driven smoothly by scroll position */
const AnimatedDot = React.memo<{
  idx: number;
  screenWidth: number;
  scrollX: SharedValue<number>;
  activeColor: string;
  idleColor: string;
  onPress: (i: number) => void;
}>(({ idx, screenWidth, scrollX, activeColor, idleColor, onPress }) => {
  const dotStyle = useAnimatedStyle(() => {
    const input = [(idx - 1) * screenWidth, idx * screenWidth, (idx + 1) * screenWidth];
    const width = interpolate(scrollX.value, input, [8, 28, 8], Extrapolation.CLAMP);
    const opacity = interpolate(scrollX.value, input, [0.42, 1, 0.42], Extrapolation.CLAMP);
    return {
      width,
      opacity,
      backgroundColor: width > 14 ? activeColor : idleColor,
    };
  });

  return (
    <Pressable onPress={() => onPress(idx)} hitSlop={10}>
      <Animated.View style={[styles.dot, dotStyle]} />
    </Pressable>
  );
});

export const OnboardingScreen: React.FC<OnboardingScreenProps> = React.memo(
  ({ theme, onComplete }) => {
    const insets = useSafeAreaInsets();
    const { width: screenWidth } = useWindowDimensions();
    const { t, language } = useApp();
    const scrollRef = useRef<React.ComponentRef<typeof Animated.ScrollView>>(null);
    const [index, setIndex] = useState(0);
    const [langPickerOpen, setLangPickerOpen] = useState(false);

    const scrollX = useSharedValue(0);
    const floatA = useSharedValue(0);
    const floatB = useSharedValue(0);

    useEffect(() => {
      floatA.value = withRepeat(
        withSequence(
          withTiming(-1, { duration: 1900, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
      floatB.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
          withTiming(-1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
    }, [floatA, floatB]);

    const onScroll = useAnimatedScrollHandler({
      onScroll: event => {
        scrollX.value = event.contentOffset.x;
      },
    });

    const slides = useMemo<SlideData[]>(
      () => [
        {
          key: 'offline',
          title: t.onboarding.slide1Title,
          body: t.onboarding.slide1Body,
        },
        {
          key: 'presets',
          title: t.onboarding.slide2Title,
          body: t.onboarding.slide2Body,
        },
        {
          key: 'share',
          title: t.onboarding.slide3Title,
          body: t.onboarding.slide3Body,
        },
      ],
      [t.onboarding],
    );

    const isLast = index === slides.length - 1;
    const langMeta = useMemo(() => getLanguageMeta(language), [language]);

    const goToSlide = useCallback(
      (targetIdx: number) => {
        const clamped = Math.max(0, Math.min(slides.length - 1, targetIdx));
        setIndex(clamped);
        scrollRef.current?.scrollTo({ x: clamped * screenWidth, animated: true });
      },
      [screenWidth, slides.length],
    );

    const handleNext = useCallback(() => {
      if (isLast) {
        onComplete();
      } else {
        goToSlide(index + 1);
      }
    }, [goToSlide, index, isLast, onComplete]);

    const handleMomentumEnd = useCallback(
      (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (screenWidth <= 0) {
          return;
        }
        const page = Math.round(event.nativeEvent.contentOffset.x / screenWidth);
        if (page >= 0 && page < slides.length && page !== index) {
          setIndex(page);
        }
      },
      [index, screenWidth, slides.length],
    );

    const isDark = theme.mode === 'dark';
    const ctaBg = isDark ? theme.colors.primary : '#047857';
    const palette = useMemo(
      () => ({
        screenBg: { backgroundColor: isDark ? theme.colors.background : '#F4FBF8' },
        langBg: {
          backgroundColor: isDark ? theme.colors.surface : '#FFFFFF',
          borderColor: isDark ? theme.colors.border : '#CFE8E0',
        },
        langText: { color: isDark ? theme.colors.text : '#0F2925' },
        skipText: { color: isDark ? theme.colors.textMuted : '#5F7E78' },
      }),
      [isDark, theme.colors.background, theme.colors.border, theme.colors.surface, theme.colors.text, theme.colors.textMuted],
    );

    return (
      <View
        style={[
          styles.container,
          palette.screenBg,
          {
            paddingTop: Math.max(18, insets.top + 10),
            paddingBottom: Math.max(24, insets.bottom + 18),
          },
        ]}>
        <TopCornerBlob isDark={isDark} />

        {/* Clean minimal top header */}
        <View style={styles.topBar}>
          <AppLogoMark
            size={36}
            showWordmark
            textColor={palette.langText.color}
            mutedColor={theme.colors.textMuted}
          />
          <View style={styles.topActions}>
            <Pressable
              onPress={() => setLangPickerOpen(true)}
              style={[styles.langChip, palette.langBg]}>
              <Text style={[styles.langChipText, palette.langText]}>
                {langMeta.nativeName}
              </Text>
            </Pressable>
            {!isLast ? (
              <Pressable onPress={onComplete} hitSlop={12}>
                <Text style={[styles.skipText, palette.skipText]}>
                  {t.common.skip}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Swipeable 3-slide animated pager */}
        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onMomentumScrollEnd={handleMomentumEnd}
          style={styles.pager}>
          {slides.map((slide, idx) => (
            <OnboardingPage
              key={slide.key}
              slide={slide}
              idx={idx}
              screenWidth={screenWidth}
              scrollX={scrollX}
              floatA={floatA}
              floatB={floatB}
              theme={theme}
            />
          ))}
        </Animated.ScrollView>

        {/* Morphing dots + pill CTA */}
        <View style={styles.footer}>
          <View style={styles.dots}>
            {slides.map((s, i) => (
              <AnimatedDot
                key={s.key}
                idx={i}
                screenWidth={screenWidth}
                scrollX={scrollX}
                activeColor={ctaBg}
                idleColor={isDark ? theme.colors.border : '#A8D3C7'}
                onPress={goToSlide}
              />
            ))}
          </View>

          <Pressable
            onPress={handleNext}
            style={({ pressed }) => [
              styles.cta,
              {
                backgroundColor: ctaBg,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}>
            <Text style={styles.ctaText}>
              {isLast
                ? formatText(t.onboarding.ctaStart, { appName: APP_NAME })
                : t.common.next}
            </Text>
          </Pressable>
        </View>

        <LanguagePickerModal
          visible={langPickerOpen}
          onClose={() => setLangPickerOpen(false)}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  cornerBlob: {
    position: 'absolute',
    top: -10,
    right: -12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    zIndex: 2,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  langChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  langChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  skipText: {
    fontSize: 15,
    fontWeight: '600',
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  artArea: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  sceneWrap: {
    width: 270,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sceneBg: {
    position: 'absolute',
  },
  centerObject: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  satTopLeft: {
    position: 'absolute',
    top: 22,
    left: 10,
  },
  satTopRight: {
    position: 'absolute',
    top: 16,
    right: 6,
  },
  satLeftMid: {
    position: 'absolute',
    top: 96,
    left: 4,
  },
  satRight: {
    position: 'absolute',
    top: 76,
    right: 12,
  },
  satBottomRight: {
    position: 'absolute',
    bottom: 16,
    right: 16,
  },
  textArea: {
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 12,
  },
  footer: {
    gap: 22,
    paddingHorizontal: 24,
    paddingTop: 6,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  cta: {
    height: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#047857',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
