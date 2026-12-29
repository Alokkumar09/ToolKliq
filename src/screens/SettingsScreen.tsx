import React, { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdSlotBanner } from '../components/AdSlotBanner';
import { ChevronRightIcon, ShieldOfflineIcon } from '../components/Icons';
import { LanguagePickerModal } from '../components/LanguagePickerModal';
import {
  APP_LOGO_COMPONENT as AppLogoMark,
  APP_NAME,
  APP_VERSION,
  EXPORT_CONFIG,
  FEATURE_FLAGS,
  LEGAL_CONFIG,
  OWNER_CONFIG,
} from '../config/appConfig';
import { useApp } from '../hooks/useApp';
import { formatText, getLanguageMeta } from '../i18n';
import { restoreLifetimePro } from '../services/monetization';
import type { ExportLocation, ThemePreference } from '../types';

export const SettingsScreen: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const {
    theme,
    themePreference,
    themeMode,
    setThemePreference,
    language,
    t,
    settings,
    updateSettings,
    clearTempCache,
    resetAllAppData,
    isPro,
    setIsPro,
    openPaywall,
    showDialog,
    showToast,
  } = useApp();
  const [langModalOpen, setLangModalOpen] = useState(false);

  const handleSetLocation = useCallback(
    (loc: ExportLocation) => {
      updateSettings({ defaultExportLocation: loc });
    },
    [updateSettings],
  );

  const handleToggleNotifs = useCallback(
    (val: boolean) => {
      updateSettings({ notificationsEnabled: val });
    },
    [updateSettings],
  );

  const handleToggleReminders = useCallback(
    (val: boolean) => {
      updateSettings({ remindersEnabled: val });
    },
    [updateSettings],
  );

  const handleClearCache = useCallback(() => {
    clearTempCache();
  }, [clearTempCache]);

  const handleRestorePurchase = useCallback(async () => {
    const res = await restoreLifetimePro();
    if (res.success) {
      setIsPro(true);
      showToast(res.message, 'success');
    } else {
      showToast(res.message, 'info');
    }
  }, [setIsPro, showToast]);

  const buildPrivacySummary = useCallback(() => {
    const base = FEATURE_FLAGS.ENABLE_ADS
      ? t.settingsScreen.privacyBodyWithAds
      : t.settingsScreen.privacyBodyNoAds;
    return FEATURE_FLAGS.ENABLE_SUBSCRIPTION
      ? `${base}${t.settingsScreen.privacyBodyBillingAddon}`
      : base;
  }, [
    t.settingsScreen.privacyBodyBillingAddon,
    t.settingsScreen.privacyBodyNoAds,
    t.settingsScreen.privacyBodyWithAds,
  ]);

  const handleShowDataSummary = useCallback(() => {
    showDialog({
      title: t.settingsScreen.dataSummaryTitle,
      message: buildPrivacySummary(),
      tone: 'info',
      confirmText: t.common.done,
    });
  }, [buildPrivacySummary, showDialog, t.common.done, t.settingsScreen.dataSummaryTitle]);

  const handleConfirmDeleteData = useCallback(() => {
    showDialog({
      title: t.settingsScreen.deleteDataConfirmTitle,
      message: t.settingsScreen.deleteDataConfirmBody,
      tone: 'warning',
      cancelText: t.common.cancel,
      confirmText: t.common.delete,
      destructive: true,
      onConfirm: () => {
        resetAllAppData();
      },
    });
  }, [
    resetAllAppData,
    showDialog,
    t.common.cancel,
    t.common.delete,
    t.settingsScreen.deleteDataConfirmBody,
    t.settingsScreen.deleteDataConfirmTitle,
  ]);

  const handleOpenExternal = useCallback(
    async (url: string, fallbackTitle: string, fallbackBody: string) => {
      if (!url) {
        showDialog({
          title: fallbackTitle,
          message: fallbackBody,
          tone: 'info',
          confirmText: t.common.done,
        });
        return;
      }
      try {
        await Linking.openURL(url);
      } catch {
        showDialog({
          title: fallbackTitle,
          message: fallbackBody,
          tone: 'info',
          confirmText: t.common.done,
        });
      }
    },
    [showDialog, t.common.done],
  );

  const handlePrivacyPolicy = useCallback(() => {
    handleOpenExternal(
      LEGAL_CONFIG.PRIVACY_POLICY_URL,
      t.settingsScreen.privacyPolicyTitle,
      buildPrivacySummary(),
    );
  }, [buildPrivacySummary, handleOpenExternal, t.settingsScreen.privacyPolicyTitle]);

  const handleTerms = useCallback(() => {
    handleOpenExternal(
      LEGAL_CONFIG.TERMS_URL,
      t.settingsScreen.termsTitle,
      formatText(t.settingsScreen.termsBody, { appName: APP_NAME }),
    );
  }, [handleOpenExternal, t.settingsScreen.termsBody, t.settingsScreen.termsTitle]);

  const handleAdChoices = useCallback(() => {
    handleOpenExternal(
      LEGAL_CONFIG.AD_CHOICES_URL,
      t.settingsScreen.adChoicesTitle,
      t.settingsScreen.privacyBodyWithAds,
    );
  }, [handleOpenExternal, t.settingsScreen.adChoicesTitle, t.settingsScreen.privacyBodyWithAds]);

  const handleSupport = useCallback(() => {
    const subject = encodeURIComponent(`${APP_NAME} v${APP_VERSION} Support`);
    handleOpenExternal(
      `mailto:${LEGAL_CONFIG.SUPPORT_EMAIL}?subject=${subject}`,
      t.settingsScreen.supportTitle,
      formatText(t.settingsScreen.noEmailAppBody, { email: LEGAL_CONFIG.SUPPORT_EMAIL }),
    );
  }, [handleOpenExternal, t.settingsScreen.noEmailAppBody, t.settingsScreen.supportTitle]);

  const handleWebsite = useCallback(() => {
    handleOpenExternal(
      OWNER_CONFIG.WEBSITE_URL,
      t.settingsScreen.websiteLabel,
      OWNER_CONFIG.WEBSITE_URL,
    );
  }, [handleOpenExternal, t.settingsScreen.websiteLabel]);

  const handleDisclaimer = useCallback(() => {
    showDialog({
      title: t.settingsScreen.disclaimerTitle,
      message: formatText(t.settingsScreen.disclaimerBody, {
        appName: APP_NAME,
        developer: LEGAL_CONFIG.DEVELOPER_NAME,
      }),
      tone: 'warning',
      confirmText: t.common.done,
    });
  }, [
    showDialog,
    t.common.done,
    t.settingsScreen.disclaimerBody,
    t.settingsScreen.disclaimerTitle,
  ]);

  const langMeta = useMemo(() => getLanguageMeta(language), [language]);

  const themeOptions = useMemo<ReadonlyArray<{ key: ThemePreference; label: string }>>(
    () => [
      { key: 'dark', label: t.settingsScreen.themeDark },
      { key: 'light', label: t.settingsScreen.themeLight },
      { key: 'system', label: t.settingsScreen.themeSystem },
    ],
    [
      t.settingsScreen.themeDark,
      t.settingsScreen.themeLight,
      t.settingsScreen.themeSystem,
    ],
  );

  const resolvedLabel =
    themeMode === 'dark' ? t.settingsScreen.themeDark : t.settingsScreen.themeLight;

  const activeModeLabel =
    themePreference === 'system'
      ? `${t.settingsScreen.themeSystem} (${resolvedLabel})`
      : resolvedLabel;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background,
          paddingTop: Math.max(10, insets.top),
        },
      ]}>
      {/* Fixed header */}
      <View
        style={[
          styles.fixedHeader,
          {
            backgroundColor: theme.colors.background,
            borderBottomColor: theme.colors.borderSubtle,
          },
        ]}>
        <Text style={[styles.screenTitle, { color: theme.colors.text }]}>
          {t.settingsScreen.title}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* Brand + Offline Privacy badge card */}
        <View
          style={[
            styles.brandCard,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}>
          <AppLogoMark
            size={48}
            showWordmark
            tagline={t.common.appTagline}
            textColor={theme.colors.text}
            mutedColor={theme.colors.textMuted}
          />
          <View
            style={[
              styles.privacyPill,
              { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primary },
            ]}>
            <ShieldOfflineIcon color={theme.colors.accent} size={15} />
            <Text style={[styles.privacyText, { color: theme.colors.accent }]}>
              {t.settingsScreen.privacyBadge}
            </Text>
          </View>
        </View>

        {/* Lifetime Ad-Free Pro — strictly gated by FEATURE_FLAGS.ENABLE_SUBSCRIPTION */}
        {FEATURE_FLAGS.ENABLE_SUBSCRIPTION ? (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
              {t.settingsScreen.membership}
            </Text>
            <Pressable
              onPress={openPaywall}
              style={({ pressed }) => [
                styles.proCard,
                {
                  backgroundColor: pressed
                    ? theme.colors.surfaceElevated
                    : theme.colors.surface,
                  borderColor: theme.colors.primary,
                },
              ]}>
              <View style={styles.proTextCol}>
                <View style={styles.proTitleRow}>
                  <Text style={[styles.proTitle, { color: theme.colors.text }]}>
                    {t.settingsScreen.proTitle}
                  </Text>
                  <View style={[styles.proBadge, { backgroundColor: theme.colors.primary }]}>
                    <Text style={[styles.proBadgeText, { color: theme.colors.primaryText }]}>
                      {isPro ? t.common.active : t.common.pro}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.proSubtitle, { color: theme.colors.textMuted }]}>
                  {isPro
                    ? t.settingsScreen.proSubtitleActive
                    : t.settingsScreen.proSubtitleFree}
                </Text>
              </View>
              <ChevronRightIcon color={theme.colors.accent} size={20} />
            </Pressable>
            {!isPro ? (
              <View
                style={[
                  styles.groupCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.borderSubtle,
                  },
                ]}>
                <Pressable
                  onPress={handleRestorePurchase}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && { backgroundColor: theme.colors.surfaceElevated },
                  ]}>
                  <View style={styles.rowText}>
                    <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                      {t.settingsScreen.restorePurchaseTitle}
                    </Text>
                    <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                      {t.settingsScreen.restorePurchaseDesc}
                    </Text>
                  </View>
                  <ChevronRightIcon color={theme.colors.textMuted} size={18} />
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Appearance: Dark / Light / System */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            {t.settingsScreen.appearance}
          </Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <View style={styles.themeBlock}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                  {t.settingsScreen.themeModeTitle}
                </Text>
                <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                  {formatText(t.settingsScreen.themeModeDesc, { mode: activeModeLabel })}
                </Text>
              </View>

              <View
                style={[
                  styles.segmentBar,
                  {
                    backgroundColor: theme.colors.surfaceMuted,
                    borderColor: theme.colors.borderSubtle,
                  },
                ]}>
                {themeOptions.map(opt => {
                  const selected = themePreference === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setThemePreference(opt.key)}
                      style={[
                        styles.segmentBtn,
                        selected && { backgroundColor: theme.colors.primary },
                      ]}>
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color: selected
                              ? theme.colors.primaryText
                              : theme.colors.textSecondary,
                          },
                        ]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </View>

        {/* Language Picker */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            {t.settingsScreen.languageSection}
          </Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Pressable
              onPress={() => setLangModalOpen(true)}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.surfaceElevated },
              ]}>
              <View
                style={[
                  styles.langBadge,
                  {
                    backgroundColor: theme.colors.primarySoft,
                    borderColor: theme.colors.primary,
                  },
                ]}>
                <Text style={[styles.langBadgeText, { color: theme.colors.accent }]}>
                  {langMeta.shortCode}
                </Text>
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                  {t.settingsScreen.languageTitle}
                </Text>
                <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                  {langMeta.nativeName} · {t.settingsScreen.languageDesc}
                </Text>
              </View>
              <ChevronRightIcon color={theme.colors.textMuted} size={18} />
            </Pressable>
          </View>
        </View>

        {/* Export Location */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            {t.settingsScreen.exportSection}
          </Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <View style={styles.segmentWrap}>
              {(
                [
                  {
                    key: 'downloads' as ExportLocation,
                    title: formatText(t.settingsScreen.downloadsTitle, {
                      appName: EXPORT_CONFIG.DOWNLOADS_SUBDIR,
                    }),
                    desc: t.settingsScreen.downloadsDesc,
                  },
                  {
                    key: 'gallery' as ExportLocation,
                    title: t.settingsScreen.galleryTitle,
                    desc: t.settingsScreen.galleryDesc,
                  },
                ]
              ).map(opt => {
                const selected = settings.defaultExportLocation === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleSetLocation(opt.key)}
                    style={[
                      styles.locOption,
                      {
                        backgroundColor: selected
                          ? theme.colors.primarySoft
                          : theme.colors.surfaceMuted,
                        borderColor: selected ? theme.colors.primary : theme.colors.borderSubtle,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.locTitle,
                        { color: selected ? theme.colors.accent : theme.colors.text },
                      ]}>
                      {opt.title}
                    </Text>
                    <Text style={[styles.locDesc, { color: theme.colors.textMuted }]}>
                      {opt.desc}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Local Notifications */}
        {FEATURE_FLAGS.ENABLE_NOTIFICATIONS ? (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
              {t.settingsScreen.notificationsSection}
            </Text>
            <View
              style={[
                styles.groupCard,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
              ]}>
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                    {t.settingsScreen.downloadAlertsTitle}
                  </Text>
                  <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                    {t.settingsScreen.downloadAlertsDesc}
                  </Text>
                </View>
                <Switch
                  value={settings.notificationsEnabled}
                  onValueChange={handleToggleNotifs}
                  trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
              <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                    {t.settingsScreen.remindersTitle}
                  </Text>
                  <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                    {t.settingsScreen.remindersDesc}
                  </Text>
                </View>
                <Switch
                  value={settings.remindersEnabled}
                  onValueChange={handleToggleReminders}
                  trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>
          </View>
        ) : null}

        {/* Privacy, Storage & Data Controls (Play Console friendly — no account needed) */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            {t.settingsScreen.privacySection}
          </Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Pressable
              onPress={handleClearCache}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.surfaceElevated },
              ]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                  {t.settingsScreen.clearCacheTitle}
                </Text>
                <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                  {t.settingsScreen.clearCacheDesc}
                </Text>
              </View>
              <ChevronRightIcon color={theme.colors.textMuted} size={18} />
            </Pressable>

            <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />

            <Pressable
              onPress={handleShowDataSummary}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.surfaceElevated },
              ]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                  {t.settingsScreen.dataSummaryTitle}
                </Text>
                <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                  {t.settingsScreen.dataSummaryDesc}
                </Text>
              </View>
              <ChevronRightIcon color={theme.colors.textMuted} size={18} />
            </Pressable>

            {FEATURE_FLAGS.ENABLE_ADS ? (
              <>
                <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />
                <Pressable
                  onPress={handleAdChoices}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && { backgroundColor: theme.colors.surfaceElevated },
                  ]}>
                  <View style={styles.rowText}>
                    <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                      {t.settingsScreen.adChoicesTitle}
                    </Text>
                    <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                      {t.settingsScreen.adChoicesDesc}
                    </Text>
                  </View>
                  <ChevronRightIcon color={theme.colors.textMuted} size={18} />
                </Pressable>
              </>
            ) : null}

            <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />

            <Pressable
              onPress={handleConfirmDeleteData}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.surfaceElevated },
              ]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.colors.danger }]}>
                  {t.settingsScreen.deleteDataTitle}
                </Text>
                <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                  {t.settingsScreen.deleteDataDesc}
                </Text>
              </View>
              <ChevronRightIcon color={theme.colors.danger} size={18} />
            </Pressable>
          </View>
        </View>

        {/* About, Legal & Government Non-Affiliation Disclaimer */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            {t.settingsScreen.aboutSection}
          </Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            <Pressable
              onPress={handlePrivacyPolicy}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.surfaceElevated },
              ]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                  {t.settingsScreen.privacyPolicyTitle}
                </Text>
                <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                  {t.settingsScreen.privacyPolicyDesc}
                </Text>
              </View>
              <ChevronRightIcon color={theme.colors.textMuted} size={18} />
            </Pressable>

            <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />

            <Pressable
              onPress={handleTerms}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.surfaceElevated },
              ]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                  {t.settingsScreen.termsTitle}
                </Text>
                <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                  {t.settingsScreen.termsDesc}
                </Text>
              </View>
              <ChevronRightIcon color={theme.colors.textMuted} size={18} />
            </Pressable>

            <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />

            <Pressable
              onPress={handleSupport}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.surfaceElevated },
              ]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                  {t.settingsScreen.supportTitle}
                </Text>
                <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                  {t.settingsScreen.supportDesc}
                </Text>
              </View>
              <ChevronRightIcon color={theme.colors.textMuted} size={18} />
            </Pressable>

            <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />

            <Pressable
              onPress={handleDisclaimer}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.surfaceElevated },
              ]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                  {t.settingsScreen.disclaimerTitle}
                </Text>
                <Text style={[styles.rowDesc, { color: theme.colors.textMuted }]}>
                  {t.settingsScreen.disclaimerDesc}
                </Text>
              </View>
              <ChevronRightIcon color={theme.colors.textMuted} size={18} />
            </Pressable>
          </View>
        </View>

        {/* Owner & Parent Company (edit once in src/config/appConfig.ts -> OWNER_CONFIG) */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            {t.settingsScreen.companySection}
          </Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderSubtle },
            ]}>
            {OWNER_CONFIG.OWNER_NAME ? (
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: theme.colors.textMuted }]}>
                  {t.settingsScreen.ownerLabel}
                </Text>
                <Text
                  style={[styles.infoValue, { color: theme.colors.text }]}
                  numberOfLines={2}>
                  {OWNER_CONFIG.OWNER_NAME}
                </Text>
              </View>
            ) : null}

            {OWNER_CONFIG.PARENT_COMPANY ? (
              <>
                <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.colors.textMuted }]}>
                    {t.settingsScreen.parentCompanyLabel}
                  </Text>
                  <Text
                    style={[styles.infoValue, { color: theme.colors.text }]}
                    numberOfLines={2}>
                    {OWNER_CONFIG.PARENT_COMPANY}
                  </Text>
                </View>
              </>
            ) : null}

            {OWNER_CONFIG.COUNTRY ? (
              <>
                <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.colors.textMuted }]}>
                    {t.settingsScreen.locationLabel}
                  </Text>
                  <Text
                    style={[styles.infoValue, { color: theme.colors.text }]}
                    numberOfLines={2}>
                    {OWNER_CONFIG.COUNTRY}
                  </Text>
                </View>
              </>
            ) : null}

            {OWNER_CONFIG.WEBSITE_URL ? (
              <>
                <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />
                <Pressable
                  onPress={handleWebsite}
                  style={({ pressed }) => [
                    styles.infoRow,
                    pressed && { backgroundColor: theme.colors.surfaceElevated },
                  ]}>
                  <Text style={[styles.infoLabel, { color: theme.colors.textMuted }]}>
                    {t.settingsScreen.websiteLabel}
                  </Text>
                  <View style={styles.linkValueWrap}>
                    <Text
                      style={[styles.infoValueLink, { color: theme.colors.accent }]}
                      numberOfLines={1}>
                      {OWNER_CONFIG.WEBSITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                    </Text>
                    <ChevronRightIcon color={theme.colors.accent} size={16} />
                  </View>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.footerInfo}>
          <Text style={[styles.footerText, { color: theme.colors.textMuted }]}>
            {APP_NAME} v{APP_VERSION} · {LEGAL_CONFIG.DEVELOPER_NAME}
          </Text>
          <Text style={[styles.footerText, { color: theme.colors.textMuted }]}>
            {formatText(t.settingsScreen.rightsReserved, {
              year: OWNER_CONFIG.COPYRIGHT_YEAR,
              company: OWNER_CONFIG.PARENT_COMPANY,
            })}
          </Text>
          <Text style={[styles.footerText, { color: theme.colors.textMuted }]}>
            {t.settingsScreen.footerTagline}
          </Text>
        </View>
      </ScrollView>

      <AdSlotBanner placement="settings" />

      <LanguagePickerModal
        visible={langModalOpen}
        onClose={() => setLangModalOpen(false)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  fixedHeader: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 16,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  brandCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  privacyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  privacyText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    paddingHorizontal: 4,
  },
  proCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  proTextCol: {
    flex: 1,
  },
  proTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  proBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  proBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  proSubtitle: {
    fontSize: 12,
    marginTop: 3,
  },
  groupCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  themeBlock: {
    padding: 14,
    gap: 12,
  },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  langBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 0,
  },
  infoValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 18,
  },
  linkValueWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  infoValueLink: {
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 14,
  },
  segmentWrap: {
    padding: 10,
    gap: 8,
  },
  locOption: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  locTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  locDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  footerInfo: {
    alignItems: 'center',
    paddingVertical: 8,
    gap: 3,
  },
  footerText: {
    fontSize: 11,
  },
});
