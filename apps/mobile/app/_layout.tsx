import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SettingsProvider, useSettings, useTheme } from '../src/state/settings';
import { ConnectivityProvider } from '../src/state/connectivity';
import { LibraryProvider } from '../src/state/library';
import { AuthProvider } from '../src/state/auth';
import { FeedProvider } from '../src/state/feed';
import { AlertsProvider } from '../src/state/alerts';
import { NotificationBanner } from '../src/components/NotificationBanner';
import { usePushRouting } from '../src/hooks/usePushRouting';
import { AnimatedSplash, splashConfig } from '../src/components/AnimatedSplash';
import { PrimaryButton } from '../src/components/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const c = useTheme();
  const { ready } = useSettings();
  const [splashDone, setSplashDone] = useState(!splashConfig.enabled);
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  usePushRouting();
  if (!ready) return null;
  return (
    <>
      <StatusBar style={c.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="story/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="viewer/[ring]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="report" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="privacy" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
      <NotificationBanner />
      {!splashDone ? <AnimatedSplash onDone={() => setSplashDone(true)} /> : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <ConnectivityProvider>
          <LibraryProvider>
            <AuthProvider>
              <AlertsProvider>
                <FeedProvider>
                  <Shell />
                </FeedProvider>
              </AlertsProvider>
            </AuthProvider>
          </LibraryProvider>
        </ConnectivityProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

/** Rendered by expo-router if a screen throws, so a bug shows a calm message instead of a white screen. */
export function ErrorBoundary({ retry }: { error: Error; retry: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16, backgroundColor: '#FFFFFF' }}>
      <Text style={{ fontSize: 22, fontWeight: '800', color: '#111111', textAlign: 'center', fontFamily: 'Georgia' }}>Something went wrong</Text>
      <Text style={{ color: '#555555', textAlign: 'center' }}>Your saved stories are safe. Please try again.</Text>
      <PrimaryButton label="Try again" onPress={retry} />
    </View>
  );
}
