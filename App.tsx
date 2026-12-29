/**
 * ToolKliq — 100% Offline Exam, Photo & PDF Toolkit
 *
 * @format
 */

import React, { useEffect } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppDialogModal } from './src/components/AppDialogModal';
import { BottomTabBar } from './src/components/BottomTabBar';
import { NoInternetScreen } from './src/components/NoInternetScreen';
import { OnboardingScreen } from './src/components/OnboardingScreen';
import { PaywallModal } from './src/components/PaywallModal';
import { ResultSheet } from './src/components/ResultSheet';
import { SplashScreen } from './src/components/SplashScreen';
import { ToastBanner } from './src/components/ToastBanner';
import { AppProvider, useApp } from './src/hooks/useApp';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { ToolsScreen } from './src/screens/ToolsScreen';
import { ToolWorkspaceScreen } from './src/screens/ToolWorkspaceScreen';

const ToolKliqShell: React.FC = () => {
  const {
    isReady,
    showOnboarding,
    completeOnboarding,
    theme,
    activeTab,
    activeTool,
    closeTool,
    resultSheet,
    closeResultSheet,
    paywallVisible,
    closePaywall,
    dialog,
    closeDialog,
    isOnline,
    checkingInternet,
    recheckInternet,
    flags,
    t,
  } = useApp();

  // Handle Android hardware back button cleanly across modals, tool screen, and tabs.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dialog) {
        closeDialog();
        return true;
      }
      if (paywallVisible) {
        closePaywall();
        return true;
      }
      if (resultSheet) {
        closeResultSheet(!resultSheet.isFromHistory);
        return true;
      }
      if (activeTool) {
        closeTool();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [
    activeTool,
    closeDialog,
    closePaywall,
    closeResultSheet,
    closeTool,
    dialog,
    paywallVisible,
    resultSheet,
  ]);

  if (!isReady) {
    return <SplashScreen theme={theme} t={t} />;
  }

  if (flags.REQUIRE_INTERNET && !isOnline) {
    return (
      <NoInternetScreen
        theme={theme}
        t={t}
        checking={checkingInternet}
        onRetry={recheckInternet}
      />
    );
  }

  if (showOnboarding) {
    return <OnboardingScreen theme={theme} onComplete={completeOnboarding} />;
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        {activeTool ? (
          <ToolWorkspaceScreen tool={activeTool.tool} />
        ) : activeTab === 'history' ? (
          <HistoryScreen />
        ) : activeTab === 'settings' ? (
          <SettingsScreen />
        ) : (
          <ToolsScreen />
        )}
      </View>

      {!activeTool ? <BottomTabBar /> : null}

      <ResultSheet />
      <PaywallModal />
      <AppDialogModal />
      <ToastBanner />
    </View>
  );
};

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AppProvider>
          <ToolKliqShell />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
