import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FastImage from 'react-native-fast-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ToolIcon } from './Icons';
import { APP_NAME, EXPORT_CONFIG } from '../config/appConfig';
import { useApp } from '../hooks/useApp';
import { formatText } from '../i18n';
import { FileExport } from '../native/ToolKliqNative';
import { formatKB, formatSavingsPercent, generateOutputFileName } from '../utils/formatters';

export const ResultSheet: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const {
    theme,
    settings,
    resultSheet,
    closeResultSheet,
    saveResultToDevice,
    shareFilePath,
    showToast,
    t,
  } = useApp();
  const [saving, setSaving] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const [beforeFailed, setBeforeFailed] = useState(false);
  const [afterFailed, setAfterFailed] = useState(false);

  useEffect(() => {
    setBeforeFailed(false);
    setAfterFailed(false);
    setSavedOnce(false);
  }, [resultSheet?.id]);

  const hasMultiple = Boolean(resultSheet?.outputPaths && resultSheet.outputPaths.length > 1);

  const handleSave = useCallback(async () => {
    if (!resultSheet || saving) {
      return;
    }
    setSaving(true);
    if (hasMultiple && resultSheet.outputPaths) {
      let okCount = 0;
      for (let i = 0; i < resultSheet.outputPaths.length; i += 1) {
        const path = resultSheet.outputPaths[i];
        const fName = resultSheet.outputFileNames?.[i] ?? `${APP_NAME}_${i + 1}`;
        const ok = await saveResultToDevice({
          id: resultSheet.id,
          outputPath: path,
          fileName: fName,
          mimeType: resultSheet.mimeType,
          fileKind: resultSheet.fileKind,
        });
        if (ok) {
          okCount += 1;
        }
      }
      if (okCount > 0) {
        setSavedOnce(true);
        showToast(`Saved ${okCount} file(s)`, 'success');
      }
      setSaving(false);
      return;
    }
    const ok = await saveResultToDevice({
      id: resultSheet.id,
      outputPath: resultSheet.outputPath,
      fileName: resultSheet.fileName,
      mimeType: resultSheet.mimeType,
      fileKind: resultSheet.fileKind,
    });
    if (ok) {
      setSavedOnce(true);
    }
    setSaving(false);
  }, [hasMultiple, resultSheet, saveResultToDevice, saving, showToast]);

  const handleSaveZip = useCallback(async () => {
    if (!resultSheet?.outputPaths?.length || zipping) {
      return;
    }
    setZipping(true);
    try {
      const zipName = generateOutputFileName(resultSheet.toolTitle || 'files', 'zip');
      const zipRes = await FileExport.zipFiles(resultSheet.outputPaths, zipName);
      await FileExport.saveToDownloads(zipRes.outputPath, zipRes.fileName, 'application/zip');
      showToast(`Saved ZIP file (${formatKB(zipRes.bytes)})`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not make ZIP file', 'error');
    } finally {
      setZipping(false);
    }
  }, [resultSheet, showToast, zipping]);

  const handleShare = useCallback(() => {
    if (!resultSheet) {
      return;
    }
    shareFilePath(resultSheet.outputPath, resultSheet.mimeType);
  }, [resultSheet, shareFilePath]);

  const handleDone = useCallback(() => {
    setSavedOnce(false);
    closeResultSheet(!resultSheet?.isFromHistory);
  }, [closeResultSheet, resultSheet?.isFromHistory]);

  if (!resultSheet) {
    return null;
  }

  const hasRange = resultSheet.minKB !== undefined || resultSheet.maxKB !== undefined;
  const isPass = resultSheet.passedLimit === true;
  const savings = formatSavingsPercent(resultSheet.originalBytes, resultSheet.outputBytes);
  const targetLabel =
    resultSheet.fileKind === 'pdf'
      ? `Downloads/${EXPORT_CONFIG.DOWNLOADS_SUBDIR}`
      : settings.defaultExportLocation === 'gallery'
        ? `Pictures/${EXPORT_CONFIG.GALLERY_ALBUM}`
        : `Downloads/${EXPORT_CONFIG.DOWNLOADS_SUBDIR}`;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={handleDone}
      statusBarTranslucent>
      <View style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}>
        <Pressable style={styles.dismissArea} onPress={handleDone} />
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

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <View style={styles.headerRow}>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: theme.colors.text }]} numberOfLines={1}>
                  {resultSheet.presetName ?? resultSheet.toolTitle}
                </Text>
                <Text style={[styles.fileName, { color: theme.colors.textMuted }]} numberOfLines={1}>
                  {resultSheet.fileName}
                </Text>
              </View>

              {hasRange ? (
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: isPass
                        ? theme.colors.successSoft
                        : theme.colors.warningSoft,
                      borderColor: isPass ? theme.colors.success : theme.colors.warning,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.statusBadgeText,
                      { color: isPass ? theme.colors.accent : theme.colors.warning },
                    ]}>
                    {isPass ? t.common.pass : t.common.check}
                  </Text>
                </View>
              ) : (
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: theme.colors.primarySoft,
                      borderColor: theme.colors.primary,
                    },
                  ]}>
                  <Text style={[styles.statusBadgeText, { color: theme.colors.accent }]}>
                    {t.common.ready}
                  </Text>
                </View>
              )}
            </View>

            <View
              style={[
                styles.heroStat,
                {
                  backgroundColor: theme.colors.surfaceMuted,
                  borderColor: theme.colors.borderSubtle,
                },
              ]}>
              <View style={styles.statCol}>
                <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>
                  {t.resultSheet.finalSize}
                </Text>
                <Text style={[styles.statValue, { color: theme.colors.accent }]}>
                  {formatKB(resultSheet.outputBytes)}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

              <View style={styles.statCol}>
                <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>
                  {resultSheet.fileKind === 'pdf'
                    ? t.resultSheet.pages
                    : t.resultSheet.dimensions}
                </Text>
                <Text style={[styles.statValueSmall, { color: theme.colors.text }]}>
                  {resultSheet.fileKind === 'pdf'
                    ? formatText(t.resultSheet.a4Unit, { count: resultSheet.pageCount ?? 1 })
                    : `${resultSheet.widthPx ?? '—'}×${resultSheet.heightPx ?? '—'} px`}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

              <View style={styles.statCol}>
                <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>
                  {t.resultSheet.change}
                </Text>
                <Text style={[styles.statValueSmall, { color: theme.colors.text }]}>{savings}</Text>
              </View>
            </View>

            {hasRange ? (
              <Text style={[styles.rangeHint, { color: theme.colors.textSecondary }]}>
                {formatText(t.resultSheet.requiredLimit, {
                  min: resultSheet.minKB ?? 0,
                  max: resultSheet.maxKB ?? '∞',
                  orig: formatKB(resultSheet.originalBytes),
                })}
                {resultSheet.qualityUsed ? ` · Q${resultSheet.qualityUsed}` : ''}
              </Text>
            ) : (
              <Text style={[styles.rangeHint, { color: theme.colors.textSecondary }]}>
                {formatText(t.resultSheet.originalLabel, {
                  orig: formatKB(resultSheet.originalBytes),
                })}{' '}
                →{' '}
                {formatText(t.resultSheet.outputLabel, {
                  out: formatKB(resultSheet.outputBytes),
                })}{' '}
                · {formatText(t.resultSheet.formatLabel, { format: resultSheet.format })}
              </Text>
            )}

            <View style={styles.compareRow}>
              {resultSheet.fileKind === 'image' && resultSheet.originalUri ? (
                <View style={styles.compareCard}>
                  <Text style={[styles.compareLabel, { color: theme.colors.textMuted }]}>
                    {formatText(t.resultSheet.beforeLabel, {
                      size: formatKB(resultSheet.originalBytes),
                    })}
                  </Text>
                  <View
                    style={[
                      styles.previewFrame,
                      { backgroundColor: theme.colors.background, borderColor: theme.colors.border },
                    ]}>
                    {!beforeFailed ? (
                      <FastImage
                        source={{
                          uri: resultSheet.originalUri,
                          cache: FastImage.cacheControl.web,
                        }}
                        style={styles.previewImage}
                        objectFit="contain"
                        onError={() => setBeforeFailed(true)}
                      />
                    ) : (
                      <View style={styles.pdfPlaceholder}>
                        <ToolIcon iconKey="photo" color={theme.colors.textMuted} size={28} />
                        <Text style={[styles.pdfPages, { color: theme.colors.textMuted }]}>
                          {resultSheet.format}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              ) : null}

              <View style={styles.compareCard}>
                <Text style={[styles.compareLabel, { color: theme.colors.accent }]}>
                  {formatText(t.resultSheet.afterLabel, {
                    size: formatKB(resultSheet.outputBytes),
                  })}
                </Text>
                <View
                  style={[
                    styles.previewFrame,
                    { backgroundColor: theme.colors.background, borderColor: theme.colors.primary },
                  ]}>
                  {resultSheet.previewUri && !afterFailed ? (
                    <FastImage
                      source={{
                        uri: resultSheet.previewUri,
                        cache: FastImage.cacheControl.web,
                      }}
                      style={styles.previewImage}
                      objectFit="contain"
                      onError={() => setAfterFailed(true)}
                    />
                  ) : (
                    <View style={styles.pdfPlaceholder}>
                      <ToolIcon
                        iconKey={resultSheet.fileKind === 'pdf' ? 'pdf' : 'photo'}
                        color={theme.colors.accent}
                        size={30}
                      />
                      <Text style={[styles.pdfTag, { color: theme.colors.accent }]}>
                        {resultSheet.fileKind === 'pdf' ? t.common.pdf : resultSheet.format}
                      </Text>
                      {resultSheet.fileKind === 'pdf' ? (
                        <Text style={[styles.pdfPages, { color: theme.colors.textMuted }]}>
                          {formatText(t.resultSheet.pageCountLabel, {
                            count: resultSheet.pageCount ?? 1,
                          })}
                        </Text>
                      ) : null}
                    </View>
                  )}
                </View>
              </View>
            </View>

            <Text style={[styles.destHint, { color: theme.colors.textMuted }]}>
              {formatText(t.resultSheet.saveLocationLabel, { location: targetLabel })}
            </Text>
          </ScrollView>

          <View style={styles.actions}>
            <Pressable
              onPress={handleSave}
              disabled={saving}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: pressed ? theme.colors.primaryPressed : theme.colors.primary,
                  opacity: saving ? 0.75 : 1,
                },
              ]}>
              {saving ? (
                <ActivityIndicator size="small" color={theme.colors.primaryText} />
              ) : (
                <Text style={[styles.primaryBtnText, { color: theme.colors.primaryText }]}>
                  {hasMultiple
                    ? savedOnce
                      ? t.resultSheet.savedAgain
                      : `Save All (${resultSheet.outputPaths?.length})`
                    : savedOnce
                      ? t.resultSheet.savedAgain
                      : t.resultSheet.downloadSave}
                </Text>
              )}
            </Pressable>

            <View style={styles.secondaryRow}>
              {hasMultiple ? (
                <Pressable
                  onPress={handleSaveZip}
                  disabled={zipping}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    {
                      backgroundColor: pressed
                        ? theme.colors.surfaceElevated
                        : theme.colors.primarySoft,
                      borderColor: theme.colors.primary,
                    },
                  ]}>
                  {zipping ? (
                    <ActivityIndicator size="small" color={theme.colors.accent} />
                  ) : (
                    <Text style={[styles.secondaryBtnText, { color: theme.colors.accent }]}>
                      Save as ZIP
                    </Text>
                  )}
                </Pressable>
              ) : (
                <Pressable
                  onPress={handleShare}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    {
                      backgroundColor: pressed
                        ? theme.colors.surfaceElevated
                        : theme.colors.surfaceMuted,
                      borderColor: theme.colors.border,
                    },
                  ]}>
                  <Text style={[styles.secondaryBtnText, { color: theme.colors.text }]}>
                    {t.common.share}
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={handleDone}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  {
                    backgroundColor: pressed
                      ? theme.colors.surfaceElevated
                      : theme.colors.surfaceMuted,
                    borderColor: theme.colors.border,
                  },
                ]}>
                <Text style={[styles.secondaryBtnText, { color: theme.colors.text }]}>
                  {t.common.done}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
});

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
    maxHeight: '88%',
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  content: {
    paddingBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
  },
  fileName: {
    fontSize: 12,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  heroStat: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  statValueSmall: {
    fontSize: 14,
    fontWeight: '700',
  },
  divider: {
    width: 1,
    height: 28,
  },
  rangeHint: {
    fontSize: 12,
    marginTop: 10,
    textAlign: 'center',
  },
  compareRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  compareCard: {
    flex: 1,
  },
  compareLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 6,
    textAlign: 'center',
  },
  previewFrame: {
    height: 156,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  pdfPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfTag: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1,
  },
  pdfPages: {
    fontSize: 12,
    marginTop: 4,
  },
  destHint: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 12,
  },
  actions: {
    gap: 10,
    paddingTop: 6,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
