import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { useApp } from '../hooks/useApp';

const StatusIcon = React.memo<{ tone: 'success' | 'error' | 'info'; color: string }>(
  ({ tone, color }) => {
    if (tone === 'success') {
      return (
        <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
          <Path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    }
    if (tone === 'error') {
      return (
        <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
          <Path
            d="M7 7l10 10M17 7L7 17"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        </Svg>
      );
    }
    return (
      <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="7.5" r="1.4" fill={color} />
        <Path d="M12 11v6" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
    );
  },
);

export const ToastBanner: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const { toast, dismissToast, theme } = useApp();
  const translateY = useSharedValue(-24);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (toast) {
      translateY.value = -24;
      opacity.value = 0;
      translateY.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) });
      opacity.value = withTiming(1, { duration: 200 });
    }
  }, [opacity, toast, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!toast) {
    return null;
  }

  const isSuccess = toast.tone === 'success';
  const isError = toast.tone === 'error';

  const accentColor = isSuccess
    ? theme.colors.success
    : isError
      ? theme.colors.danger
      : theme.colors.primary;

  const softBg = isSuccess
    ? theme.colors.successSoft
    : isError
      ? theme.colors.dangerSoft
      : theme.colors.primarySoft;

  const labelText = isSuccess ? 'Success' : isError ? 'Oops!' : 'Notice';

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { top: Math.max(12, insets.top + 8) }]}>
      <Animated.View style={[styles.animWrap, animatedStyle]}>
        <Pressable
          onPress={dismissToast}
          style={[
            styles.toast,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: accentColor,
            },
          ]}>
          <View style={[styles.stripe, { backgroundColor: accentColor }]} />
          <View style={[styles.iconBadge, { backgroundColor: softBg }]}>
            <StatusIcon tone={toast.tone} color={accentColor} />
          </View>
          <View style={styles.textCol}>
            <Text style={[styles.label, { color: accentColor }]}>{labelText}</Text>
            <Text style={[styles.text, { color: theme.colors.text }]} numberOfLines={3}>
              {toast.text}
            </Text>
          </View>
          <Pressable onPress={dismissToast} hitSlop={10} style={styles.closeBtn}>
            <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
              <Path
                d="M7 7l10 10M17 7L7 17"
                stroke={theme.colors.textMuted}
                strokeWidth={2.4}
                strokeLinecap="round"
              />
            </Svg>
          </Pressable>
        </Pressable>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    alignItems: 'center',
    zIndex: 1000,
  },
  animWrap: {
    width: '100%',
    maxWidth: 420,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingLeft: 0,
    paddingRight: 12,
    paddingVertical: 11,
    borderRadius: 15,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 9,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
  },
  stripe: {
    width: 4.5,
    alignSelf: 'stretch',
    marginVertical: -11,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    gap: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  closeBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
