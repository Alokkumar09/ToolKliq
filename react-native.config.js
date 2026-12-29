module.exports = {
  dependencies: {
    'react-native-iap': {
      platforms: {
        // Disabled on Android while FEATURE_FLAGS.ENABLE_SUBSCRIPTION is false
        // to avoid the NitroIap / clang++ 19 crash & OOM on Windows (NDK 28.2).
        // Remove this override when enabling Play Billing.
        android: null,
      },
    },
  },
};
