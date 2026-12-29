import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { CustomPresetModal } from '../components/CustomPresetModal';
import { ChevronRightIcon, SearchIcon, ToolIcon } from '../components/Icons';
import { APP_LOGO_COMPONENT as AppLogoMark, FEATURE_FLAGS } from '../config/appConfig';
import { buildToolListRows } from '../data/toolsCatalog';
import { useApp } from '../hooks/useApp';
import type { ExamPreset, ThemeTokens, ToolDefinition, ToolListRow, ToolSection } from '../types';
import { useDebounce } from '../utils/useDebounce';

const GRID_COLUMNS = 3;

const TOOL_COLORS: Record<string, { dark: string; light: string }> = {
  // PDF Tools (distinct iLovePDF-style flat hues)
  tool_img_to_pdf: { dark: '#FBBF24', light: '#F59E0B' },
  tool_merge_pdf: { dark: '#FB7185', light: '#E85D43' },
  tool_split_pdf: { dark: '#F87171', light: '#E14D3B' },
  tool_id_card_a4: { dark: '#38BDF8', light: '#0284C7' },
  tool_compress_pdf: { dark: '#84CC16', light: '#65A30D' },
  tool_pdf_to_jpg: { dark: '#FACC15', light: '#EAB308' },
  tool_watermark_pdf: { dark: '#C084FC', light: '#9333EA' },
  tool_rotate_pdf: { dark: '#60A5FA', light: '#2563EB' },
  tool_page_numbers: { dark: '#FB923C', light: '#EA580C' },
  tool_crop_pdf: { dark: '#2DD4BF', light: '#0D9488' },
  tool_organize_pdf: { dark: '#F472B6', light: '#DB2777' },
  // Image Tools
  tool_compress_kb: { dark: '#34D399', light: '#059669' },
  tool_resize: { dark: '#38BDF8', light: '#0284C7' },
  tool_convert: { dark: '#A78BFA', light: '#7C3AED' },
  tool_long_image: { dark: '#FB923C', light: '#EA580C' },
  tool_batch_convert: { dark: '#2DD4BF', light: '#0D9488' },
  // Govt Exam Presets
  preset_ssc_photo: { dark: '#34D399', light: '#059669' },
  preset_ssc_signature: { dark: '#FBBF24', light: '#D97706' },
  preset_upsc_photo: { dark: '#C084FC', light: '#9333EA' },
  preset_upsc_signature: { dark: '#FB7185', light: '#E11D48' },
  preset_rrb_photo: { dark: '#38BDF8', light: '#0284C7' },
  preset_rrb_signature: { dark: '#F87171', light: '#DC2626' },
  preset_banking_photo: { dark: '#22D3EE', light: '#0891B2' },
  preset_banking_signature: { dark: '#84CC16', light: '#65A30D' },
  preset_passport_photo: { dark: '#A78BFA', light: '#7C3AED' },
  preset_thumbprint: { dark: '#2DD4BF', light: '#0D9488' },
  preset_photo_dop_stamp: { dark: '#FB923C', light: '#EA580C' },
};

function getToolColor(tool: ToolDefinition, theme: ThemeTokens): string {
  const entry = TOOL_COLORS[tool.id];
  if (entry) {
    return theme.mode === 'dark' ? entry.dark : entry.light;
  }
  return theme.colors.accent;
}

const ThemeToggleIcon = React.memo<{ isDark: boolean; color: string }>(({ isDark, color }) =>
  isDark ? (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="4.5" stroke={color} strokeWidth={2} />
      <Path
        d="M12 2.5v2.2M12 19.3v2.2M4.7 4.7l1.6 1.6M17.7 17.7l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.7 19.3l1.6-1.6M17.7 6.3l1.6-1.6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  ) : (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
      <Path
        d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5Z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  ),
);

interface ToolTileProps {
  tool: ToolDefinition;
  theme: ThemeTokens;
  onPress: (tool: ToolDefinition) => void;
}

const ToolTile = React.memo<ToolTileProps>(({ tool, theme, onPress }) => {
  const handlePress = useCallback(() => {
    onPress(tool);
  }, [onPress, tool]);

  const iconColor = useMemo(() => getToolColor(tool, theme), [theme, tool]);

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.tileCard,
        {
          backgroundColor: pressed ? theme.colors.surfaceElevated : theme.colors.surface,
          borderColor: pressed ? iconColor : theme.colors.borderSubtle,
        },
        pressed && styles.tilePressed,
      ]}>
      <ToolIcon iconKey={tool.iconKey} color={iconColor} size={52} />
      <Text style={[styles.tileTitle, { color: theme.colors.text }]} numberOfLines={2}>
        {tool.title}
      </Text>
    </Pressable>
  );
});

const TileGridRow = React.memo<{
  items: ToolDefinition[];
  theme: ThemeTokens;
  onPress: (tool: ToolDefinition) => void;
}>(({ items, theme, onPress }) => {
  const spacerCount = Math.max(0, GRID_COLUMNS - items.length);

  return (
    <View style={styles.tileRow}>
      {items.map(tool => (
        <ToolTile key={tool.id} tool={tool} theme={theme} onPress={onPress} />
      ))}
      {spacerCount >= 1 ? <View style={styles.tileSpacer} /> : null}
      {spacerCount >= 2 ? <View style={styles.tileSpacer} /> : null}
    </View>
  );
});

interface PresetRowProps extends ToolTileProps {
  onEdit?: (preset: ExamPreset) => void;
}

const PresetListRow = React.memo<PresetRowProps>(({ tool, theme, onPress, onEdit }) => {
  const handlePress = useCallback(() => {
    onPress(tool);
  }, [onPress, tool]);

  const handleEdit = useCallback(() => {
    if (tool.preset && onEdit) {
      onEdit(tool.preset);
    }
  }, [onEdit, tool.preset]);

  const iconColor = useMemo(() => getToolColor(tool, theme), [theme, tool]);
  const isCustom = Boolean(tool.preset?.isCustom);

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.listCard,
        {
          backgroundColor: pressed ? theme.colors.surfaceElevated : theme.colors.surface,
          borderColor: pressed ? iconColor : theme.colors.borderSubtle,
        },
      ]}>
      <View style={styles.listIconWrap}>
        <ToolIcon iconKey={tool.iconKey} color={iconColor} size={28} />
      </View>

      <View style={styles.listTextCol}>
        <View style={styles.listTitleRow}>
          <Text style={[styles.listTitle, { color: theme.colors.text }]} numberOfLines={1}>
            {tool.title}
          </Text>
          {isCustom ? (
            <View style={[styles.customPill, { backgroundColor: theme.colors.primarySoft }]}>
              <Text style={[styles.customPillText, { color: theme.colors.accent }]}>CUSTOM</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.listSubtitle, { color: theme.colors.textMuted }]} numberOfLines={1}>
          {tool.subtitle}
        </Text>
      </View>

      {isCustom && onEdit ? (
        <Pressable
          onPress={handleEdit}
          hitSlop={10}
          style={[
            styles.editBtn,
            { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
          ]}>
          <Text style={[styles.editBtnText, { color: theme.colors.textSecondary }]}>Edit</Text>
        </Pressable>
      ) : (
        <ChevronRightIcon color={theme.colors.textMuted} size={18} />
      )}
    </Pressable>
  );
});

const SectionHeaderRow = React.memo<{
  title: string;
  section: ToolSection;
  theme: ThemeTokens;
  onAddPreset?: () => void;
}>(({ title, section, theme, onAddPreset }) => (
  <View style={styles.sectionHeaderRow}>
    <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>{title}</Text>
    {section === 'presets' && onAddPreset ? (
      <Pressable
        onPress={onAddPreset}
        hitSlop={8}
        style={[
          styles.addPresetBtn,
          {
            backgroundColor: theme.colors.primarySoft,
            borderColor: theme.colors.primary,
          },
        ]}>
        <Text style={[styles.addPresetText, { color: theme.colors.accent }]}>+ Add Size</Text>
      </Pressable>
    ) : null}
  </View>
));

const keyExtractor = (item: ToolListRow): string => item.id;
const getItemType = (item: ToolListRow): string => item.type;

export const ToolsScreen: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const {
    theme,
    themeMode,
    toggleTheme,
    openTool,
    isPro,
    openPaywall,
    t,
    language,
    customPresets,
  } = useApp();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [presetModalVisible, setPresetModalVisible] = useState(false);
  const [editingPreset, setEditingPreset] = useState<ExamPreset | null>(null);

  const debouncedQuery = useDebounce(searchInput, 260);

  const listRows = useMemo(
    () => buildToolListRows(debouncedQuery, 'all', t, customPresets),
    [customPresets, debouncedQuery, t],
  );

  const handleToggleSearch = useCallback(() => {
    setSearchOpen(prev => {
      if (prev) {
        setSearchInput('');
      }
      return !prev;
    });
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchInput('');
  }, []);

  const handleOpenNewPreset = useCallback(() => {
    setEditingPreset(null);
    setPresetModalVisible(true);
  }, []);

  const handleEditPreset = useCallback((preset: ExamPreset) => {
    setEditingPreset(preset);
    setPresetModalVisible(true);
  }, []);

  const handleClosePresetModal = useCallback(() => {
    setPresetModalVisible(false);
    setEditingPreset(null);
  }, []);

  const renderItem = useCallback<ListRenderItem<ToolListRow>>(
    ({ item }) => {
      if (item.type === 'header') {
        return (
          <SectionHeaderRow
            title={item.title}
            section={item.section}
            theme={theme}
            onAddPreset={handleOpenNewPreset}
          />
        );
      }
      if (item.type === 'empty') {
        return (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}>
            <Text style={[styles.emptyText, { color: theme.colors.textMuted }]}>
              {item.message}
            </Text>
          </View>
        );
      }
      if (item.type === 'list_row') {
        return (
          <PresetListRow
            tool={item.tool}
            theme={theme}
            onPress={openTool}
            onEdit={handleEditPreset}
          />
        );
      }
      return <TileGridRow items={item.items} theme={theme} onPress={openTool} />;
    },
    [handleEditPreset, handleOpenNewPreset, openTool, theme],
  );

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background,
          paddingTop: Math.max(10, insets.top),
        },
      ]}>
      {/* Minimal fixed top bar (iLovePDF style) */}
      <View
        style={[
          styles.fixedHeader,
          {
            backgroundColor: theme.colors.background,
            borderBottomColor: theme.colors.borderSubtle,
          },
        ]}>
        <View style={styles.brandWrap}>
          <AppLogoMark
            size={32}
            showWordmark
            textColor={theme.colors.text}
            mutedColor={theme.colors.textMuted}
          />
        </View>

        <View style={styles.topActions}>
          <Pressable
            onPress={handleToggleSearch}
            hitSlop={8}
            accessibilityLabel={t.toolsScreen.searchPlaceholder}
            style={styles.iconActionBtn}>
            <SearchIcon
              color={searchOpen ? theme.colors.primary : theme.colors.text}
              size={20}
            />
          </Pressable>

          <Pressable
            onPress={toggleTheme}
            hitSlop={8}
            accessibilityLabel={t.settingsScreen.themeModeTitle}
            style={styles.iconActionBtn}>
            <ThemeToggleIcon isDark={themeMode === 'dark'} color={theme.colors.text} />
          </Pressable>

          {FEATURE_FLAGS.ENABLE_SUBSCRIPTION ? (
            <Pressable
              onPress={openPaywall}
              hitSlop={6}
              style={[
                styles.proPill,
                {
                  backgroundColor: isPro ? theme.colors.successSoft : theme.colors.surface,
                  borderColor: isPro ? theme.colors.primary : theme.colors.border,
                },
              ]}>
              <Text
                style={[
                  styles.proPillText,
                  { color: isPro ? theme.colors.accent : theme.colors.text },
                ]}>
                {isPro ? t.common.pro : t.common.goPro}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Expandable clean search bar directly under fixed header */}
      {searchOpen ? (
        <View
          style={[
            styles.searchBarWrap,
            {
              backgroundColor: theme.colors.background,
              borderBottomColor: theme.colors.borderSubtle,
            },
          ]}>
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}>
            <SearchIcon color={theme.colors.textMuted} size={16} />
            <TextInput
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder={t.toolsScreen.searchPlaceholder}
              placeholderTextColor={theme.colors.textMuted}
              style={[styles.searchInput, { color: theme.colors.text }]}
              autoFocus
              returnKeyType="search"
              autoCorrect={false}
            />
            {searchInput.length > 0 ? (
              <Pressable onPress={handleClearSearch} hitSlop={10}>
                <Text style={[styles.clearText, { color: theme.colors.textMuted }]}>
                  {t.common.clear}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <FlashList
        data={listRows}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        getItemType={getItemType}
        drawDistance={480}
        extraData={`${theme.mode}_${language}_${customPresets.length}`}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />

      <CustomPresetModal
        visible={presetModalVisible}
        editingPreset={editingPreset}
        onClose={handleClosePresetModal}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  fixedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brandWrap: {
    flex: 1,
    minWidth: 0,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginLeft: 2,
  },
  proPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  searchBarWrap: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  clearText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 28,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    paddingBottom: 9,
    paddingHorizontal: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  addPresetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  addPresetText: {
    fontSize: 11,
    fontWeight: '800',
  },
  tileRow: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 9,
  },
  tileCard: {
    flex: 1,
    aspectRatio: 0.94,
    borderRadius: 15,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 1,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  tilePressed: {
    transform: [{ scale: 0.96 }],
  },
  tileSpacer: {
    flex: 1,
  },
  tileTitle: {
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 15,
    textAlign: 'center',
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 12,
    marginBottom: 8,
  },
  listIconWrap: {
    width: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listTextCol: {
    flex: 1,
  },
  listTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  customPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  customPillText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  editBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  editBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  listSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  emptyCard: {
    padding: 24,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
});
