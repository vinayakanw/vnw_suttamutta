import React, { type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { flag } from '../theme/tokens';
import { haptic } from '../lib/native';
import { Column } from './Column';

/**
 * Sign-in / sign-up stage: warm crumpled-paper backdrop with a centered editorial masthead and scrollable card layout.
 */
export function AuthStage({ children, onClose, closeLabel }: { children: ReactNode; onClose: () => void; closeLabel: string }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <Image
        source={require('../../assets/images/crumpled-paper.jpg')}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        fadeDuration={0}
        accessibilityIgnoresInvertColors
      />
      <View style={[StyleSheet.absoluteFill, styles.veil]} pointerEvents="none" />

      <Column max={460}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <View style={styles.spacer} />
          <View style={styles.brandWrap}>
            <Text style={styles.brand}>ಸುತ್ತಮುತ್ತ</Text>
            <View style={styles.brandLine} accessibilityElementsHidden>
              <View style={{ flex: 1, backgroundColor: flag.yellow }} />
              <View style={{ flex: 1, backgroundColor: flag.red }} />
            </View>
          </View>
          <Pressable
            onPress={() => { haptic(); onClose(); }}
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            hitSlop={10}
            style={({ pressed }) => [styles.close, pressed && { opacity: 0.65, transform: [{ scale: 0.94 }] }]}
          >
            <Ionicons name="close" size={20} color="#111111" />
          </Pressable>
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </Column>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#EAE4DC' },
  veil: { backgroundColor: 'rgba(255, 252, 247, 0.36)' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 8 },
  spacer: { width: 40 },
  brandWrap: { alignItems: 'center' },
  brand: { color: '#111111', fontSize: 24, fontWeight: '900' },
  brandLine: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 3, width: '100%', flexDirection: 'row' },
  close: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: 'rgba(17,17,17,0.12)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 18, paddingTop: 10 },
});
