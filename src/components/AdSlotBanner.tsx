import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AD_CONFIG, FEATURE_FLAGS } from '../config/appConfig';
import { useApp } from '../hooks/useApp';

type AdMobComponents = {
  BannerAd: React.ComponentType<{
    unitId: string;
    size: string;
    requestOptions?: { requestNonPersonalizedAdsOnly?: boolean };
    onAdFailedToLoad?: () => void;
    onAdLoaded?: () => void;
  }>;
  BannerAdSize: {
    ANCHORED_ADAPTIVE_BANNER: string;
  };
};

interface AdSlotBannerProps {
  /** Strictly allow banners only on secondary tabs (History / Settings). */
  placement: 'history' | 'settings';
}

export const AdSlotBanner: React.FC<AdSlotBannerProps> = React.memo(({ placement }) => {
  const { shouldShowAds, theme } = useApp();
  const [adsLib, setAdsLib] = useState<AdMobComponents | null>(null);
  const [failed, setFailed] = useState(false);

  const enabled = FEATURE_FLAGS.ENABLE_ADS && shouldShowAds && !failed;

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let mounted = true;
    import('react-native-google-mobile-ads')
      .then(mod => {
        if (mounted && mod.BannerAd && mod.BannerAdSize) {
          setAdsLib({
            BannerAd: mod.BannerAd as unknown as AdMobComponents['BannerAd'],
            BannerAdSize: mod.BannerAdSize as unknown as AdMobComponents['BannerAdSize'],
          });
        }
      })
      .catch(() => {
        if (mounted) {
          setFailed(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, [enabled, placement]);

  if (!FEATURE_FLAGS.ENABLE_ADS || !shouldShowAds || failed || !adsLib) {
    return null;
  }

  const { BannerAd, BannerAdSize } = adsLib;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surfaceMuted,
          borderTopColor: theme.colors.borderSubtle,
        },
      ]}>
      <BannerAd
        unitId={AD_CONFIG.ANDROID_BANNER_UNIT_ID}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: 52,
    overflow: 'hidden',
  },
});
