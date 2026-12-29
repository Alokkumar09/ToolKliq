import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  APP_LOGO_COMPONENT as AppLogoMark,
  FEATURE_FLAGS,
  SUBSCRIPTION_CONFIG,
} from '../config/appConfig';
import { useApp } from '../hooks/useApp';
import { formatText } from '../i18n';
import {
  getLifetimeProPrice,
  purchaseLifetimePro,
  restoreLifetimePro,
} from '../services/monetization';

export const PaywallModal: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const { theme, paywallVisible, closePaywall, isPro, setIsPro, showToast, t } = useApp();
  const [price, setPrice] = useState<string>(SUBSCRIPTION_CONFIG.DISPLAY_PRICE_FALLBACK);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!FEATURE_FLAGS.ENABLE_SUBSCRIPTION || !paywallVisible) {
      return;
    }
    let mounted = true;
    getLifetimeProPrice().then(p => {
      if (mounted) {
        setPrice(p);
      }
    });
    return () => {
      mounted = false;
    };
  }, [paywallVisible]);

  const handleBuy = useCallback(async () => {
    setBusy(true);
    const result = await purchaseLifetimePro();
    setBusy(false);
    if (result.success) {
      setIsPro(true);
      closePaywall();
      showToast(t.toasts.proUnlocked, 'success');
    } else {
      showToast(result.message, 'info');
    }
  }, [closePaywall, setIsPro, showToast, t.toasts.proUnlocked]);

  const handleRestore = useCallback(async () => {
    setBusy(true);
    const result = await restoreLifetimePro();
    setBusy(false);
    if (result.success) {
      setIsPro(true);
      closePaywall();
      showToast(result.message, 'success');
    } else {
      showToast(result.message, 'info');
    }
  }, [closePaywall, setIsPro, showToast]);

  if (!FEATURE_FLAGS.ENABLE_SUBSCRIPTION || !paywallVisible) {
    return null;
  }

  const perks = [t.paywall.perk1, t.paywall.perk2, t.paywall.perk3];

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={closePaywall}
      statusBarTranslucent>
      <View style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}>
        <Pressable style={styles.dismiss} onPress={closePaywall} />
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              paddingBottom: Math.max(20, insets.bottom + 14),
            },
          ]}>
          <View style={styles.logoWrap}>
            <AppLogoMark size={52} />
          </View>

          <View style={[styles.pill, { backgroundColor: theme.colors.primarySoft }]}>
            <Text style={[styles.pillText, { color: theme.colors.accent }]}>
              {t.paywall.pill}
            </Text>
          </View>

          <Text style={[styles.title, { color: theme.colors.text }]}>
            {t.settingsScreen.proTitle}
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            {t.settingsScreen.proSubtitleFree}
          </Text>

          <View
            style={[
              styles.perksBox,
              {
                backgroundColor: theme.colors.surfaceMuted,
                borderColor: theme.colors.borderSubtle,
              },
            ]}>
            {perks.map(perk => (
              <View key={perk} style={styles.perkRow}>
                <View style={[styles.checkDot, { backgroundColor: theme.colors.primary }]} />
                <Text style={[styles.perkText, { color: theme.colors.text }]}>{perk}</Text>
              </View>
            ))}
          </View>

          {isPro ? (
            <View style={[styles.activeBanner, { backgroundColor: theme.colors.successSoft }]}>
              <Text style={[styles.activeText, { color: theme.colors.accent }]}>
                {t.paywall.activeBanner}
              </Text>
            </View>
          ) : (
            <Pressable
              onPress={handleBuy}
              disabled={busy}
              style={({ pressed }) => [
                styles.buyBtn,
                {
                  backgroundColor: pressed ? theme.colors.primaryPressed : theme.colors.primary,
                },
              ]}>
              {busy ? (
                <ActivityIndicator size="small" color={theme.colors.primaryText} />
              ) : (
                <Text style={[styles.buyText, { color: theme.colors.primaryText }]}>
                  {formatText(t.paywall.unlockBtn, { price })}
                </Text>
              )}
            </Pressable>
          )}

          <View style={styles.footerRow}>
            <Pressable onPress={handleRestore} disabled={busy} hitSlop={10}>
              <Text style={[styles.linkText, { color: theme.colors.textSecondary }]}>
                {t.paywall.restoreBtn}
              </Text>
            </Pressable>
            <Pressable onPress={closePaywall} hitSlop={10}>
              <Text style={[styles.linkText, { color: theme.colors.textMuted }]}>
                {t.common.notNow}
              </Text>
            </Pressable>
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
  dismiss: {
    flex: 1,
  },
  card: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 24,
    alignItems: 'center',
  },
  logoWrap: {
    marginBottom: 14,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 10,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  perksBox: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginTop: 18,
    gap: 10,
  },
  perkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  perkText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  activeBanner: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 18,
    alignItems: 'center',
  },
  activeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  buyBtn: {
    width: '100%',
    height: 52,
    borderRadius: 15,
    marginTop: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyText: {
    fontSize: 15,
    fontWeight: '800',
  },
  footerRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingHorizontal: 6,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
