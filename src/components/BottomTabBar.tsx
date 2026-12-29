import React, { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabIcon } from './Icons';
import { useApp } from '../hooks/useApp';
import type { TabKey } from '../types';

export const BottomTabBar: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const { activeTab, setActiveTab, theme, history, t } = useApp();

  const tabs = useMemo<ReadonlyArray<{ key: TabKey; label: string }>>(
    () => [
      { key: 'tools', label: t.tabs.tools },
      { key: 'history', label: t.tabs.history },
      { key: 'settings', label: t.tabs.settings },
    ],
    [t.tabs.history, t.tabs.settings, t.tabs.tools],
  );

  const handlePress = useCallback(
    (tab: TabKey) => {
      setActiveTab(tab);
    },
    [setActiveTab],
  );

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.colors.tabBar,
          borderTopColor: theme.colors.borderSubtle,
          paddingBottom: Math.max(8, insets.bottom),
        },
      ]}>
      {tabs.map(tab => {
        const focused = activeTab === tab.key;
        const color = focused ? theme.colors.primary : theme.colors.textMuted;
        const showCount = tab.key === 'history' && history.length > 0;

        return (
          <Pressable
            key={tab.key}
            onPress={() => handlePress(tab.key)}
            style={styles.tabItem}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}>
            <View style={styles.iconWrap}>
              {focused ? (
                <View style={[styles.activePill, { backgroundColor: theme.colors.primarySoft }]} />
              ) : null}
              <TabIcon tab={tab.key} color={color} size={21} />
              {showCount ? (
                <View style={[styles.badge, { backgroundColor: theme.colors.primary }]}>
                  <Text style={[styles.badgeText, { color: theme.colors.primaryText }]}>
                    {history.length > 99 ? '99' : history.length}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.label, focused ? styles.labelActive : styles.labelIdle, { color }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    flexShrink: 0,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconWrap: {
    width: 48,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePill: {
    position: 'absolute',
    width: 48,
    height: 30,
    borderRadius: 15,
  },
  badge: {
    position: 'absolute',
    top: -1,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  label: {
    fontSize: 11,
  },
  labelActive: {
    fontWeight: '800',
  },
  labelIdle: {
    fontWeight: '600',
  },
});
