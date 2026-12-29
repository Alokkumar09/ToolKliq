import {
  AD_CONFIG,
  FEATURE_FLAGS,
  SUBSCRIPTION_CONFIG,
} from '../config/appConfig';

let adsInitialized = false;
let iapInitialized = false;

/**
 * Safely initializes Google Mobile Ads only when FEATURE_FLAGS.ENABLE_ADS is true
 * and the user is not Pro. Never throws when offline or SDK unavailable.
 */
export async function initAdsIfEnabled(isPro: boolean): Promise<boolean> {
  if (!FEATURE_FLAGS.ENABLE_ADS || isPro) {
    return false;
  }
  if (adsInitialized) {
    return true;
  }
  try {
    const adsModule = await import('react-native-google-mobile-ads');
    const mobileAds = adsModule.default;
    await mobileAds().initialize();
    adsInitialized = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * Rewarded ad trigger that safely no-ops and grants access when offline,
 * Pro, or ENABLE_ADS === false.
 */
export async function showRewardedAdIfEnabled(isPro: boolean): Promise<boolean> {
  if (!FEATURE_FLAGS.ENABLE_ADS || isPro) {
    return true;
  }
  try {
    const adsModule = await import('react-native-google-mobile-ads');
    const { RewardedAd, RewardedAdEventType, AdEventType } = adsModule;
    const rewarded = RewardedAd.createForAdRequest(AD_CONFIG.ANDROID_REWARDED_UNIT_ID, {
      requestNonPersonalizedAdsOnly: true,
    });

    return await new Promise<boolean>(resolve => {
      let settled = false;
      const finish = (result: boolean) => {
        if (!settled) {
          settled = true;
          unsubscribeLoaded();
          unsubscribeEarned();
          unsubscribeError();
          unsubscribeClosed();
          resolve(result);
        }
      };

      const timeout = setTimeout(() => finish(true), 6000);

      const unsubscribeLoaded = rewarded.addAdEventListener(
        RewardedAdEventType.LOADED,
        () => {
          clearTimeout(timeout);
          rewarded.show().catch(() => finish(true));
        },
      );
      const unsubscribeEarned = rewarded.addAdEventListener(
        RewardedAdEventType.EARNED_REWARD,
        () => {
          clearTimeout(timeout);
          finish(true);
        },
      );
      const unsubscribeError = rewarded.addAdEventListener(AdEventType.ERROR, () => {
        clearTimeout(timeout);
        finish(true);
      });
      const unsubscribeClosed = rewarded.addAdEventListener(AdEventType.CLOSED, () => {
        clearTimeout(timeout);
        finish(true);
      });

      rewarded.load();
    });
  } catch {
    return true;
  }
}

export interface ProPurchaseResult {
  success: boolean;
  message: string;
  price?: string;
}

/**
 * Strictly bypassed when FEATURE_FLAGS.ENABLE_SUBSCRIPTION === false.
 */
export async function initSubscriptionIfEnabled(): Promise<boolean> {
  if (!FEATURE_FLAGS.ENABLE_SUBSCRIPTION) {
    return false;
  }
  if (iapInitialized) {
    return true;
  }
  try {
    const iap = await import('react-native-iap');
    if (typeof iap.initConnection === 'function') {
      await iap.initConnection();
      iapInitialized = true;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function getLifetimeProPrice(): Promise<string> {
  if (!FEATURE_FLAGS.ENABLE_SUBSCRIPTION) {
    return SUBSCRIPTION_CONFIG.DISPLAY_PRICE_FALLBACK;
  }
  try {
    const iap = await import('react-native-iap');
    if (typeof iap.fetchProducts === 'function') {
      const products = await iap.fetchProducts({
        skus: [SUBSCRIPTION_CONFIG.LIFETIME_PRO_SKU],
        type: 'in-app',
      });
      const match = Array.isArray(products) ? products[0] : undefined;
      if (match && typeof match.displayPrice === 'string' && match.displayPrice) {
        return match.displayPrice;
      }
    }
  } catch {
    // Fallback to configured local price when offline or store unavailable.
  }
  return SUBSCRIPTION_CONFIG.DISPLAY_PRICE_FALLBACK;
}

export async function purchaseLifetimePro(): Promise<ProPurchaseResult> {
  if (!FEATURE_FLAGS.ENABLE_SUBSCRIPTION) {
    return { success: false, message: 'Subscriptions are disabled in this build.' };
  }
  try {
    const connected = await initSubscriptionIfEnabled();
    if (!connected) {
      return {
        success: false,
        message: 'Connect to the internet to complete your purchase.',
      };
    }
    const iap = await import('react-native-iap');
    if (typeof iap.requestPurchase === 'function') {
      await iap.requestPurchase({
        request: {
          google: {
            skus: [SUBSCRIPTION_CONFIG.LIFETIME_PRO_SKU],
          },
          apple: {
            sku: SUBSCRIPTION_CONFIG.LIFETIME_PRO_SKU,
          },
        },
        type: 'in-app',
      });
      return {
        success: true,
        message: 'Opening Play Store checkout...',
      };
    }
    return {
      success: false,
      message: 'Purchases are not available on this phone.',
    };
  } catch (err) {
    const text = err instanceof Error ? err.message : 'Purchase cancelled.';
    return { success: false, message: text };
  }
}

export async function restoreLifetimePro(): Promise<ProPurchaseResult> {
  if (!FEATURE_FLAGS.ENABLE_SUBSCRIPTION) {
    return { success: false, message: 'Purchases are disabled in this build.' };
  }
  try {
    const connected = await initSubscriptionIfEnabled();
    if (!connected) {
      return {
        success: false,
        message: 'Connect to the internet to check past purchases.',
      };
    }
    const iap = await import('react-native-iap');
    if (typeof iap.getAvailablePurchases === 'function') {
      const purchases = await iap.getAvailablePurchases();
      const found = Array.isArray(purchases)
        ? purchases.some(p => p.productId === SUBSCRIPTION_CONFIG.LIFETIME_PRO_SKU)
        : false;
      return found
        ? { success: true, message: 'Your ad-free upgrade has been restored!' }
        : { success: false, message: 'No previous purchase found for this account.' };
    }
    return { success: false, message: 'Could not check past purchases right now.' };
  } catch {
    return { success: false, message: 'Could not restore purchases right now.' };
  }
}
