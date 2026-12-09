import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, type ColorValue } from 'react-native';
import { useSettings, useT, useTheme } from '../../src/state/settings';
import type { IconName } from '../../src/components/ui';

const tab = (on: IconName, off: IconName) => ({ color, focused }: { color: ColorValue; focused: boolean }) => <Ionicons name={focused ? on : off} size={24} style={{ color }} />;

/** Rounded clapperboard + centered play icon matching the classic Reels mark. */
function ReelsIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
  const cut = focused ? '#000000' : color;
  return (
    <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.8, borderColor: color, backgroundColor: focused ? color : 'transparent', overflow: 'hidden' }}>
      <View style={{ height: 6.5, width: '100%', flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', borderBottomWidth: 1.7, borderBottomColor: cut }}>
        <View style={{ width: 2, height: 10, backgroundColor: cut, transform: [{ rotate: '-28deg' }] }} />
        <View style={{ width: 2, height: 10, backgroundColor: cut, transform: [{ rotate: '-28deg' }] }} />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="play" size={10} style={{ color: cut, marginLeft: 1.5 }} />
      </View>
    </View>
  );
}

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
      <Tabs.Screen name="reels" options={{ tabBarStyle: { backgroundColor: '#000', borderTopColor: '#2A2A2A', borderTopWidth: 1, height: 58 + insets.bottom, paddingTop: 6 }, tabBarActiveTintColor: '#FFFFFF', title: t('tabReels'), tabBarAccessibilityLabel: t('tabReels'), tabBarIcon: ({ color, focused }) => <ReelsIcon color={color} focused={focused} /> }} />
      <Tabs.Screen name="explore" options={{ title: t('tabExplore'), tabBarAccessibilityLabel: t('tabExplore'), tabBarIcon: tab('compass', 'compass-outline') }} />
      <Tabs.Screen name="saved" options={{ title: t('tabSaved'), tabBarAccessibilityLabel: t('tabSaved'), tabBarIcon: ({ color, focused }) => <FontAwesome name={focused ? 'bookmark' : 'bookmark-o'} size={22} style={{ color }} /> }} />
      <Tabs.Screen name="you" options={{ title: t('tabYou'), tabBarAccessibilityLabel: t('tabYou'), tabBarIcon: tab('person', 'person-outline') }} />
    </Tabs>
  );
}
