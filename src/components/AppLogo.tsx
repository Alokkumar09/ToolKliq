import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { APP_NAME } from '../config/appConfig';

const APP_LOGO_IMAGE = require('../assets/logo.png');

export interface AppLogoProps {
  size?: number;
  showWordmark?: boolean;
  tagline?: string;
  textColor?: string;
  mutedColor?: string;
}

function splitWordmark(name: string): { head: string; accent: string } {
  const match = name.match(/^([A-Z]?[a-z0-9]+)([A-Z][A-Za-z0-9]*)$/);
  if (match) {
    return { head: match[1], accent: match[2] };
  }
  return { head: name, accent: '' };
}

export const AppLogo: React.FC<AppLogoProps> = React.memo(
  ({
    size = 40,
    showWordmark = false,
    tagline,
    textColor = '#F1F5F9',
    mutedColor = '#7E90A8',
  }) => {
    const pad = Math.max(2, Math.round(size * 0.08));
    const innerSize = size - pad * 2;
    const radius = Math.round(size * 0.24);

    const icon = (
      <View
        style={[
          styles.iconFrame,
          {
            width: size,
            height: size,
            borderRadius: radius,
            padding: pad,
          },
        ]}>
        <Image
          source={APP_LOGO_IMAGE}
          style={{ width: innerSize, height: innerSize }}
          resizeMode="contain"
        />
      </View>
    );

    if (!showWordmark) {
      return icon;
    }

    const { head, accent } = splitWordmark(APP_NAME);

    return (
      <View style={styles.row}>
        {icon}
        <View style={styles.wordmarkCol}>
          <Text style={[styles.wordmark, { color: textColor, fontSize: Math.max(16, size * 0.44) }]}>
            {head}
            {accent ? <Text style={styles.accent}>{accent}</Text> : null}
          </Text>
          {tagline ? (
            <Text style={[styles.tagline, { color: mutedColor }]} numberOfLines={1}>
              {tagline}
            </Text>
          ) : null}
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  iconFrame: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#CBD5E1',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  wordmarkCol: {
    flexShrink: 1,
  },
  wordmark: {
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  accent: {
    color: '#10B981',
  },
  tagline: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
});
