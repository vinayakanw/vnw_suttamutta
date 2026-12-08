import React from 'react';
import { Link } from 'expo-router';
import { Text, View } from 'react-native';
import { useTheme } from '../src/state/settings';

export default function NotFound() {
  const c = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: c.bg }}>
      <Text style={{ color: c.text, fontSize: 20, fontWeight: '800' }}>This page doesn’t exist</Text>
      <Link href="/" style={{ color: c.brand, fontWeight: '800', fontSize: 16 }}>Go to Home</Link>
    </View>
  );
}
