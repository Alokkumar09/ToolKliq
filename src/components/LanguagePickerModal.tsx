import React, { useCallback } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { SUPPORTED_LANGUAGES, type AppLanguage, type LanguageMeta } from '../i18n';
import { useApp } from '../hooks/useApp';
import type { ThemeTokens } from '../types';

interface LanguagePickerModalProps {
  visible: boolean;
  onClose: () => void;
}

const LanguageRow = React.memo<{
  item: LanguageMeta;
  selected: boolean;
  theme: ThemeTokens;
  onSelect: (code: AppLanguage) => void;
}>(({ item, selected, theme, onSelect }) => {
  const handlePress = useCallback(() => {
    onSelect(item.code);
  }, [item.code, onSelect]);

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: selected
            ? theme.colors.primarySoft
            : pressed
              ? theme.colors.surfaceElevated
              : theme.colors.surfaceMuted,
          borderColor: selected ? theme.colors.primary : theme.colors.borderSubtle,
        },
      ]}>
      <View
        style={[
          styles.badge,
          {
            backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
            borderColor: selected ? theme.colors.primary : theme.colors.border,
          },
        ]}>
        <Text
          style={[
            styles.badgeText,
            { color: selected ? theme.colors.primaryText : theme.colors.textSecondary },
          ]}>
          {item.shortCode}
        </Text>
      </View>

      <View style={styles.textCol}>
        <Text style={[styles.nativeName, { color: theme.colors.text }]}>{item.nativeName}</Text>
        <Text style={[styles.englishName, { color: theme.colors.textMuted }]}>
          {item.englishName}
        </Text>
      </View>

      {selected ? (
        <View style={[styles.checkCircle, { backgroundColor: theme.colors.primary }]}>
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke={theme.colors.primaryText}
              strokeWidth={3.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      ) : null}
    </Pressable>
  );
});

const keyExtractor = (item: LanguageMeta): string => item.code;

export const LanguagePickerModal: React.FC<LanguagePickerModalProps> = React.memo(
  ({ visible, onClose }) => {
    const insets = useSafeAreaInsets();
    const { theme, language, setLanguage, t } = useApp();

    const handleSelect = useCallback(
      (code: AppLanguage) => {
        setLanguage(code);
        onClose();
      },
      [onClose, setLanguage],
    );

    const renderItem = useCallback<ListRenderItem<LanguageMeta>>(
      ({ item }) => (
        <LanguageRow
          item={item}
          selected={item.code === language}
          theme={theme}
          onSelect={handleSelect}
        />
      ),
      [handleSelect, language, theme],
    );

    if (!visible) {
      return null;
    }

    return (
      <Modal
        visible
        transparent
        animationType="slide"
        onRequestClose={onClose}
        statusBarTranslucent>
        <View style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}>
          <Pressable style={styles.dismissArea} onPress={onClose} />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                paddingBottom: Math.max(18, insets.bottom + 14),
              },
            ]}>
            <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
            <View style={styles.header}>
              <Text style={[styles.title, { color: theme.colors.text }]}>
                {t.settingsScreen.languageModalTitle}
              </Text>
              <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
                {t.settingsScreen.languageModalSubtitle}
              </Text>
            </View>

            <View style={styles.listWrap}>
              <FlashList
                data={SUPPORTED_LANGUAGES}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                extraData={`${language}_${theme.mode}`}
                showsVerticalScrollIndicator={false}
              />
            </View>

            <Pressable
              onPress={onClose}
              style={[
                styles.closeBtn,
                {
                  backgroundColor: theme.colors.surfaceMuted,
                  borderColor: theme.colors.border,
                },
              ]}>
              <Text style={[styles.closeText, { color: theme.colors.text }]}>
                {t.common.close}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  },
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '78%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  listWrap: {
    height: 360,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
  },
  badge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  textCol: {
    flex: 1,
  },
  nativeName: {
    fontSize: 15,
    fontWeight: '700',
  },
  englishName: {
    fontSize: 11,
    marginTop: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
