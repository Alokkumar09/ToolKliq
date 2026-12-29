import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import FastImage from 'react-native-fast-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdSlotBanner } from '../components/AdSlotBanner';
import { SearchIcon, ToolIcon } from '../components/Icons';
import { useApp } from '../hooks/useApp';
import { formatText, type TranslationSchema } from '../i18n';
import type { HistoryItem, ThemeTokens, ToolDefinition } from '../types';
import { formatKB, formatRelativeTime } from '../utils/formatters';
import { useDebounce } from '../utils/useDebounce';

function inferFallbackIcon(item: HistoryItem): ToolDefinition['iconKey'] {
  if (item.fileKind === 'pdf') {
    return 'pdf';
  }
  const label = `${item.presetName ?? ''} ${item.toolTitle}`.toLowerCase();
  if (label.includes('sign')) {
    return 'signature';
  }
  if (label.includes('thumb')) {
    return 'thumb';
  }
  if (label.includes('date') || label.includes('dop') || label.includes('stamp')) {
    return 'stamp';
  }
  if (label.includes('passport')) {
    return 'passport';
  }
  return 'photo';
}

const HistoryThumbnail = React.memo<{
  item: HistoryItem;
  theme: ThemeTokens;
  pdfLabel: string;
}>(({ item, theme, pdfLabel }) => {
  const candidates = useMemo(() => {
    const raw = [item.savedUri, item.previewUri, item.sourceUri];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const uri of raw) {
      if (uri && !seen.has(uri)) {
        seen.add(uri);
        out.push(uri);
      }
    }
    return out;
  }, [item.previewUri, item.savedUri, item.sourceUri]);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setAttempt(0);
  }, [item.id, item.savedUri, item.previewUri, item.sourceUri]);

  const handleError = useCallback(() => {
    setAttempt(prev => prev + 1);
  }, []);

  const currentUri = candidates[attempt];

  return (
    <View
      style={[
        styles.thumbBox,
        {
          backgroundColor: currentUri ? theme.colors.surfaceMuted : theme.colors.primarySoft,
          borderColor: theme.colors.border,
        },
      ]}>
      {currentUri ? (
        <FastImage
          key={currentUri}
          source={{
            uri: currentUri,
            cache: FastImage.cacheControl.web,
          }}
          style={styles.thumbImg}
          objectFit="cover"
          onError={handleError}
        />
      ) : (
        <View style={styles.thumbFallback}>
          <ToolIcon
            iconKey={inferFallbackIcon(item)}
            color={theme.colors.accent}
            size={22}
          />
          <Text style={[styles.thumbFallbackText, { color: theme.colors.accent }]}>
            {item.fileKind === 'pdf' ? pdfLabel : item.format}
          </Text>
        </View>
      )}
    </View>
  );
});

interface HistoryRowProps {
  item: HistoryItem;
  theme: ThemeTokens;
  t: TranslationSchema;
  onSave: (item: HistoryItem) => void;
  onShare: (item: HistoryItem) => void;
  onPreview: (item: HistoryItem) => void;
  onDelete: (item: HistoryItem) => void;
}

const HistoryRow = React.memo<HistoryRowProps>(
  ({ item, theme, t, onSave, onShare, onPreview, onDelete }) => {
    const handleSave = useCallback(() => onSave(item), [item, onSave]);
    const handleShare = useCallback(() => onShare(item), [item, onShare]);
    const handlePreview = useCallback(() => onPreview(item), [item, onPreview]);
    const handleDelete = useCallback(() => onDelete(item), [item, onDelete]);

    const dimsLabel =
      item.fileKind === 'pdf'
        ? formatText(t.resultSheet.a4Unit, { count: item.pageCount ?? 1 })
        : item.widthPx && item.heightPx
          ? `${item.widthPx}×${item.heightPx} px`
          : item.format;

    const locationLabel =
      item.savedLocation === 'gallery'
        ? t.historyScreen.galleryLabel
        : t.historyScreen.downloadsLabel;

    return (
      <View
        style={[
          styles.card,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
        ]}>
        <Pressable onPress={handlePreview} style={styles.topRow}>
          <HistoryThumbnail item={item} theme={theme} pdfLabel={t.common.pdf} />

          <View style={styles.metaCol}>
            <View style={styles.titleRow}>
              <Text style={[styles.fileTitle, { color: theme.colors.text }]} numberOfLines={1}>
                {item.presetName ?? item.toolTitle}
              </Text>
              {item.passedLimit !== undefined ? (
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: item.passedLimit
                        ? theme.colors.successSoft
                        : theme.colors.warningSoft,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.statusText,
                      { color: item.passedLimit ? theme.colors.accent : theme.colors.warning },
                    ]}>
                    {item.passedLimit ? t.common.pass : t.common.check}
                  </Text>
                </View>
              ) : null}
            </View>

            <Text style={[styles.sizeLine, { color: theme.colors.accent }]}>
              {formatKB(item.originalBytes)} → {formatKB(item.outputBytes)}
            </Text>

            <Text style={[styles.subMeta, { color: theme.colors.textMuted }]} numberOfLines={1}>
              {dimsLabel} · {formatRelativeTime(item.createdAt)}
              {item.savedLocation
                ? ` · ${formatText(t.historyScreen.savedTag, { location: locationLabel })}`
                : ''}
            </Text>
          </View>
        </Pressable>

        <View style={[styles.actionRow, { borderTopColor: theme.colors.borderSubtle }]}>
          <Pressable onPress={handleSave} style={styles.actionBtn}>
            <Text style={[styles.actionPrimary, { color: theme.colors.accent }]}>
              {t.common.save}
            </Text>
          </Pressable>
          <View style={[styles.actionSep, { backgroundColor: theme.colors.borderSubtle }]} />
          <Pressable onPress={handleShare} style={styles.actionBtn}>
            <Text style={[styles.actionText, { color: theme.colors.textSecondary }]}>
              {t.common.share}
            </Text>
          </Pressable>
          <View style={[styles.actionSep, { backgroundColor: theme.colors.borderSubtle }]} />
          <Pressable onPress={handlePreview} style={styles.actionBtn}>
            <Text style={[styles.actionText, { color: theme.colors.textSecondary }]}>
              {t.common.preview}
            </Text>
          </Pressable>
          <View style={[styles.actionSep, { backgroundColor: theme.colors.borderSubtle }]} />
          <Pressable onPress={handleDelete} style={styles.actionBtn}>
            <Text style={[styles.actionDanger, { color: theme.colors.danger }]}>
              {t.common.delete}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  },
);

const keyExtractor = (item: HistoryItem): string => item.id;

export const HistoryScreen: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const {
    theme,
    history,
    saveResultToDevice,
    shareFilePath,
    openResultSheet,
    deleteHistoryItem,
    clearHistory,
    showDialog,
    t,
    language,
  } = useApp();
  const [searchInput, setSearchInput] = useState('');
  const debouncedQuery = useDebounce(searchInput, 260);

  const filteredHistory = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) {
      return history;
    }
    return history.filter(
      item =>
        item.fileName.toLowerCase().includes(q) ||
        item.toolTitle.toLowerCase().includes(q) ||
        (item.presetName?.toLowerCase().includes(q) ?? false) ||
        item.format.toLowerCase().includes(q),
    );
  }, [debouncedQuery, history]);

  const stats = useMemo(() => {
    const totalSaved = history.reduce(
      (sum, item) => sum + Math.max(0, item.originalBytes - item.outputBytes),
      0,
    );
    return {
      count: history.length,
      totalSaved,
    };
  }, [history]);

  const handleSave = useCallback(
    (item: HistoryItem) => {
      saveResultToDevice({
        id: item.id,
        outputPath: item.outputPath,
        fileName: item.fileName,
        mimeType: item.mimeType,
        fileKind: item.fileKind,
      });
    },
    [saveResultToDevice],
  );

  const handleShare = useCallback(
    (item: HistoryItem) => {
      shareFilePath(item.outputPath, item.mimeType);
    },
    [shareFilePath],
  );

  const handlePreview = useCallback(
    (item: HistoryItem) => {
      openResultSheet({
        id: item.id,
        fileName: item.fileName,
        fileKind: item.fileKind,
        mimeType: item.mimeType,
        originalUri: item.sourceUri,
        outputPath: item.outputPath,
        previewUri: item.savedUri ?? item.previewUri,
        originalBytes: item.originalBytes,
        outputBytes: item.outputBytes,
        widthPx: item.widthPx,
        heightPx: item.heightPx,
        pageCount: item.pageCount,
        format: item.format,
        toolTitle: item.toolTitle,
        presetName: item.presetName,
        minKB: item.minKB,
        maxKB: item.maxKB,
        passedLimit: item.passedLimit,
        isFromHistory: true,
      });
    },
    [openResultSheet],
  );

  const handleDelete = useCallback(
    (item: HistoryItem) => {
      deleteHistoryItem(item.id);
    },
    [deleteHistoryItem],
  );

  const confirmClearAll = useCallback(() => {
    showDialog({
      title: t.historyScreen.clearTitle,
      message: t.historyScreen.clearBody,
      tone: 'warning',
      cancelText: t.common.cancel,
      confirmText: t.common.clearAll,
      destructive: true,
      onConfirm: clearHistory,
    });
  }, [
    clearHistory,
    showDialog,
    t.common.cancel,
    t.common.clearAll,
    t.historyScreen.clearBody,
    t.historyScreen.clearTitle,
  ]);

  const renderItem = useCallback<ListRenderItem<HistoryItem>>(
    ({ item }) => (
      <HistoryRow
        item={item}
        theme={theme}
        t={t}
        onSave={handleSave}
        onShare={handleShare}
        onPreview={handlePreview}
        onDelete={handleDelete}
      />
    ),
    [handleDelete, handlePreview, handleSave, handleShare, t, theme],
  );

  const emptyComponent = useMemo(
    () => (
      <View
        style={[
          styles.emptyBox,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ]}>
        <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
          {debouncedQuery ? t.historyScreen.emptySearchTitle : t.historyScreen.emptyTitle}
        </Text>
        <Text style={[styles.emptyBody, { color: theme.colors.textMuted }]}>
          {debouncedQuery ? t.historyScreen.emptySearchBody : t.historyScreen.emptyBody}
        </Text>
      </View>
    ),
    [
      debouncedQuery,
      t.historyScreen.emptyBody,
      t.historyScreen.emptySearchBody,
      t.historyScreen.emptySearchTitle,
      t.historyScreen.emptyTitle,
      theme,
    ],
  );

  const countWord =
    stats.count === 1 ? t.historyScreen.itemSingular : t.historyScreen.itemPlural;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background,
          paddingTop: Math.max(10, insets.top),
        },
      ]}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={[styles.title, { color: theme.colors.text }]}>
              {t.historyScreen.title}
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
              {stats.count} {countWord}
              {stats.totalSaved > 0
                ? ` · ${formatText(t.historyScreen.savedSuffix, {
                    size: formatKB(stats.totalSaved),
                  })}`
                : ''}
            </Text>
          </View>
          {history.length > 0 ? (
            <Pressable
              onPress={confirmClearAll}
              style={[
                styles.clearBtn,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}>
              <Text style={[styles.clearBtnText, { color: theme.colors.danger }]}>
                {t.common.clear}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {history.length > 0 ? (
          <View
            style={[
              styles.searchBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}>
            <SearchIcon color={theme.colors.textMuted} size={17} />
            <TextInput
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder={t.historyScreen.searchPlaceholder}
              placeholderTextColor={theme.colors.textMuted}
              style={[styles.searchInput, { color: theme.colors.text }]}
              autoCorrect={false}
            />
          </View>
        ) : null}
      </View>

      <View style={styles.listWrap}>
        <FlashList
          data={filteredHistory}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          drawDistance={480}
          extraData={`${theme.mode}_${language}`}
          ListEmptyComponent={emptyComponent}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      </View>

      <AdSlotBanner placement="history" />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 12,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  listWrap: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 11,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  thumbBox: {
    width: 58,
    height: 58,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  thumbFallbackText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  metaCol: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileTitle: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  statusText: {
    fontSize: 9,
    fontWeight: '800',
  },
  sizeLine: {
    fontSize: 12,
    fontWeight: '700',
  },
  subMeta: {
    fontSize: 11,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    height: 40,
  },
  actionBtn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionSep: {
    width: StyleSheet.hairlineWidth,
    height: 20,
  },
  actionPrimary: {
    fontSize: 12,
    fontWeight: '800',
  },
  actionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  actionDanger: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyBox: {
    padding: 28,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 28,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
});
