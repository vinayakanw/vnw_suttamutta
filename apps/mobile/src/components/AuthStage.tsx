import React, { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AUTH_FRAME, coverRect } from '../lib/frame';
import { Column } from './Column';

/**
 * Sign-in / sign-up stage: the form sits inside the white window of the torn-newspaper artwork. The window position is computed
 * from the image geometry for any screen size; if it cannot fit (extreme aspect ratios) a plain white page is used instead.
 * Strictly black and white by design.
 */
export function AuthStage({ children, onClose, closeLabel }: { children: ReactNode; onClose: () => void; closeLabel: string }) {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const win = size.w > 0 ? coverRect(AUTH_FRAME, size.w, size.h) : null;

  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <Column max={520} style={{ backgroundColor: '#FFFFFF' }}>
        <View style={{ flex: 1 }} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((p) => (p.w === width && p.h === height ? p : { w: width, h: height })); }}>
          {win ? <Image source={require('../../assets/images/auth-frame.jpg')} style={{ position: 'absolute', left: 0, top: 0, width: size.w, height: size.h }} resizeMode="stretch" accessibilityIgnoresInvertColors /> : null}
          {win ? (
            <View style={{ position: 'absolute', left: win.x, top: win.y, width: win.w, height: win.h }}>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 4 }}>{children}</ScrollView>
            </View>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingTop: insets.top + 64 }}>{children}</ScrollView>
          )}
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={8}
            style={[styles.close, { top: insets.top + 8 }]}>
            <Ionicons name="close" size={22} color="#111111" />
          </Pressable>
        </View>
      </Column>
    </View>
  );
}

const styles = StyleSheet.create({
  close: { position: 'absolute', right: 12, width: 40, height: 40, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#111111', alignItems: 'center', justifyContent: 'center' },
});
