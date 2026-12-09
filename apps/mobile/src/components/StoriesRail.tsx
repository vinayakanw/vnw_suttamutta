import React, { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSettings, useTheme } from '../state/settings';
import { sourceColor, space } from '../theme/tokens';
import { haptic } from '../lib/native';
import { initials } from '../lib/text';
import { SafeThumb } from './ui';

export interface Ring { key: string; label: string; unseen: boolean; count: number; photo: string | null; monogram: string; onPress: () => void }

/**
 * Story rings. Each ring shows the real photo of that section's newest story (or the publisher's monogram when no outlet supplied a
 * photo; never a generic icon). A double ring (yellow inside, red outside) means unseen stories; tap to watch them like Instagram stories.
 */
export const StoriesRail = memo(function StoriesRail({ rings }: { rings: Ring[] }) {
  const c = useTheme();
  const { dataSaver } = useSettings();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {rings.map((r) => (
        <Pressable key={r.key} onPress={() => { haptic(); r.onPress(); }} accessibilityRole="button" accessibilityLabel={`${r.label}${r.unseen ? ', new' : ''}`} style={styles.item}>
          <View style={[styles.outer, { borderColor: r.unseen ? c.brand : c.border }]}>
            <View style={[styles.inner, { borderColor: r.unseen ? c.accent : 'transparent', backgroundColor: c.surfaceAlt }]}>
              {(() => {
                const mono = <View style={[styles.photo, { backgroundColor: sourceColor(r.monogram), alignItems: 'center', justifyContent: 'center' }]}><Text style={styles.mono}>{initials(r.monogram)}</Text></View>;
                return r.photo && !dataSaver ? <SafeThumb uri={r.photo} style={styles.photo} resizeMode="cover" fallback={mono} /> : mono;
              })()}
            </View>
            {r.unseen && r.count > 0 ? (
              <View style={[styles.count, { backgroundColor: c.brand, borderColor: c.bg }]}><Text style={styles.countText}>{r.count > 99 ? '99+' : r.count}</Text></View>
            ) : null}
          </View>
          <Text style={{ color: r.unseen ? c.text : c.textMuted, fontSize: 11.5, fontWeight: r.unseen ? '700' : '500', maxWidth: 82, textAlign: 'center' }} numberOfLines={2}>{r.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: space.lg, gap: 14, paddingVertical: space.sm },
  item: { alignItems: 'center', gap: 6, width: 84 },
  outer: { width: 72, height: 72, borderRadius: 36, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  inner: { width: 62, height: 62, borderRadius: 31, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: 54, height: 54, borderRadius: 27, overflow: 'hidden' },
  mono: { color: '#fff', fontWeight: '800', fontSize: 17 },
  count: { position: 'absolute', right: -2, top: -2, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  countText: { color: '#fff', fontSize: 11, fontWeight: '800' },
});
