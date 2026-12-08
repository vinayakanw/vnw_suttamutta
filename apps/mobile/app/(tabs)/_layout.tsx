import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ColorValue } from 'react-native';
import { useSettings, useT, useTheme } from '../../src/state/settings';
import type { IconName } from '../../src/components/ui';

const tab = (on: IconName, off: IconName) => ({ color, focused }: { color: ColorValue; focused: boolean }) => <Ionicons name={focused ? on : off} size={24} style={{ color }} />;

export default function TabsLayout() {
  const c = useTheme();
  const t = useT();
  const { onboarded } = useSettings();
  const insets = useSafeAreaInsets();
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false, tabBarShowLabel: true, tabBarLabelStyle: { fontSize: 10.5, fontWeight: '700' }, tabBarActiveTintColor: c.text, tabBarInactiveTintColor: c.textFaint,
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.border, borderTopWidth: 1, height: 58 + insets.bottom, paddingTop: 6 },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabHome'), tabBarAccessibilityLabel: t('tabHome'), tabBarIcon: tab('home', 'home-outline') }} />
      <Tabs.Screen name="reels" options={{ tabBarStyle: { backgroundColor: '#000', borderTopColor: '#2A2A2A', borderTopWidth: 1, height: 58 + insets.bottom, paddingTop: 6 }, tabBarActiveTintColor: '#FFFFFF', title: t('tabReels'), tabBarAccessibilityLabel: t('tabReels'), tabBarIcon: tab('film', 'film-outline') }} />
      <Tabs.Screen name="explore" options={{ title: t('tabExplore'), tabBarAccessibilityLabel: t('tabExplore'), tabBarIcon: tab('compass', 'compass-outline') }} />
      <Tabs.Screen name="saved" options={{ title: t('tabSaved'), tabBarAccessibilityLabel: t('tabSaved'), tabBarIcon: tab('bookmark', 'bookmark-outline') }} />
      <Tabs.Screen name="you" options={{ title: t('tabYou'), tabBarAccessibilityLabel: t('tabYou'), tabBarIcon: tab('person', 'person-outline') }} />
    </Tabs>
  );
}
