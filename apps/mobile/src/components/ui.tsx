import React, { memo, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings, useT, useTheme } from '../state/settings';
import { label, radius, sourceColor, space } from '../theme/tokens';
import { initials } from '../lib/text';
import { haptic } from '../lib/native';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Source monogram: a rounded square in the publisher's own stable colour. */
export const Avatar = memo(function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: Math.round(size * 0.28), backgroundColor: sourceColor(name), alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.36 }}>{initials(name)}</Text>
    </View>
  );
});

/** Safe thumbnail image that falls back cleanly (never renders a broken image box) and avoids cropping by default. */
export const SafeThumb = memo(function SafeThumb({ uri, style, resizeMode = 'contain', fallback = null }: {
  uri: string; style?: StyleProp<ImageStyle>; resizeMode?: 'contain' | 'cover'; fallback?: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [uri]);
  if (failed) return <>{fallback}</>;
  return <Image source={{ uri }} style={style} resizeMode={resizeMode} fadeDuration={120} onError={() => setFailed(true)} accessibilityIgnoresInvertColors />;
});

/** Small uppercase label ("kicker"). */
export function Kicker({ children, color, style }: { children: ReactNode; color?: string; style?: StyleProp<any> }) {
  const c = useTheme();
  return <Text style={[label, { color: color ?? c.textMuted, letterSpacing: 0.9 }, style]}>{children}</Text>;
}

/** Thin or thick horizontal divider. */
export function Rule({ thick, color, style }: { thick?: boolean; color?: string; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return <View style={[{ height: thick ? 2 : StyleSheet.hairlineWidth * 2, backgroundColor: color ?? c.border }, style]} />;
}

export const Chip = memo(function Chip({ label: text, icon, active, onPress, small, dot, style }: { label: string; icon?: IconName; active?: boolean; onPress?: () => void; small?: boolean; dot?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: !!active }} accessibilityLabel={text}
      onPress={() => { haptic(); onPress?.(); }} disabled={!onPress}
      style={({ pressed }) => [styles.chip, small && { paddingVertical: 5, paddingHorizontal: 9 }, { backgroundColor: active ? c.text : c.surface, borderColor: active ? c.text : c.border }, pressed && onPress && { opacity: 0.7, transform: [{ scale: 0.97 }] }, style]}
    >
      {icon ? <Ionicons name={icon} size={small ? 12 : 14} color={active ? c.bg : c.textMuted} /> : null}
      <Text style={{ color: active ? c.bg : c.text, fontWeight: '700', fontSize: small ? 12 : 13 }} numberOfLines={1}>{text}</Text>
      {dot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.brand }} /> : null}
    </Pressable>
  );
});

export const IconButton = memo(function IconButton({ icon, onPress, label: text, color, size = 22, badge, style }: { icon: IconName; onPress: () => void; label: string; color?: string; size?: number; badge?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={text} hitSlop={10} onPress={() => { haptic(); onPress(); }} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }, style]}>
      <Ionicons name={icon} size={size} color={color ?? c.text} />
      {badge ? <View style={{ position: 'absolute', top: 5, right: 5, width: 9, height: 9, borderRadius: 5, backgroundColor: c.brand, borderWidth: 2, borderColor: c.bg }} /> : null}
    </Pressable>
  );
});

/** Bottom sheet with a grab handle and softly rounded top corners. */
export function Sheet({ visible, onClose, title, children, tall }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; tall?: boolean }) {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('close')} />
      <View style={[styles.sheet, { backgroundColor: c.bg, borderColor: c.border, paddingBottom: insets.bottom + space.md, maxHeight: tall ? '92%' : '82%' }]}>
        <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginTop: 8 }} />
        {title ? (
          <View style={[styles.sheetHead, { borderColor: c.border }]}>
            <Text style={{ color: c.text, fontSize: 20, fontWeight: '800', flex: 1 }}>{title}</Text>
            <IconButton icon="close" label={t('close')} onPress={onClose} size={22} />
          </View>
        ) : null}
        {children}
      </View>
    </Modal>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginBottom: space.lg }}>
      <Kicker style={{ marginBottom: space.sm }}>{title}</Kicker>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{children}</View>
    </View>
  );
}

/** Primary = solid brand red; neutral = soft grey. Rounded rectangles with a clear label. */
export const PrimaryButton = memo(function PrimaryButton({ label: text, onPress, icon, loading, disabled, tone = 'brand', style }: { label: string; onPress: () => void; icon?: IconName; loading?: boolean; disabled?: boolean; tone?: 'brand' | 'neutral'; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const solid = tone === 'brand';
  const fg = solid ? c.onBrand : c.text;
  const off = !!loading || !!disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={text} accessibilityState={{ disabled: off }} onPress={() => { haptic(); onPress(); }} disabled={off}
      style={({ pressed }) => [styles.btn, { backgroundColor: solid ? c.brand : c.surfaceAlt, opacity: off ? 0.5 : pressed ? 0.8 : 1 }, pressed && !off && { transform: [{ scale: 0.985 }] }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={17} color={fg} /> : null}
          <Text style={{ color: fg, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{text}</Text>
        </>
      )}
    </Pressable>
  );
});

export function EmptyState({ icon, title, hint, action }: { icon: IconName; title: string; hint?: string; action?: ReactNode }) {
  const c = useTheme();
  return (
    <View style={styles.empty}>
      {!c.isDark ? <Image source={require('../../assets/images/crumpled-paper.jpg')} style={[StyleSheet.absoluteFill, { opacity: 0.28 }]} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      <View style={{ width: 68, height: 68, borderRadius: radius.md, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={30} color={c.textMuted} /></View>
      <Text style={{ color: c.text, fontSize: 21, fontWeight: '800', textAlign: 'center' }}>{title}</Text>
      {hint ? <Text style={{ color: c.textMuted, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 320 }}>{hint}</Text> : null}
      {action ? <View style={{ marginTop: space.sm, gap: space.sm, alignItems: 'stretch', alignSelf: 'stretch', paddingHorizontal: space.lg }}>{action}</View> : null}
    </View>
  );
}

export function SkeletonCard() {
  const c = useTheme();
  const bar = (w: string | number, h = 12) => <View style={{ width: w as any, height: h, backgroundColor: c.surfaceAlt, borderRadius: 4 }} />;
  return (
    <View style={{ padding: space.lg, gap: 10, borderBottomWidth: 1, borderColor: c.border }}>
      {bar(90, 10)}{bar('94%', 22)}{bar('70%', 22)}{bar('40%', 10)}
      <View style={{ height: 180, backgroundColor: c.surface, marginTop: 4, borderRadius: radius.md }} />
    </View>
  );
}

export const SettingRow = memo(function SettingRow({ icon, label: text, value, onPress, right }: { icon: IconName; label: string; value?: string; onPress?: () => void; right?: ReactNode }) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [styles.row, { borderColor: c.border }, pressed && onPress && { opacity: 0.68 }]}>
      <View style={{ width: 34, height: 34, borderRadius: radius.md, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={18} color={c.text} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{text}</Text>
        {value ? <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2, lineHeight: 18 }}>{value}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={c.textFaint} /> : null)}
    </Pressable>
  );
});

/** Screen heading: large title with an optional right-hand control. */
export function ScreenTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm }}>
      <Text style={{ color: c.text, fontSize: 30, fontWeight: '900', letterSpacing: -0.8 }}>{children}</Text>
      {right}
    </View>
  );
}

export function useIsKannada() { return useSettings().language === 'kn'; }

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth * 2 },
  iconBtn: { padding: 6, alignItems: 'center', justifyContent: 'center', minWidth: 40, minHeight: 40 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: space.lg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, borderBottomWidth: 1, marginBottom: space.md },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, paddingHorizontal: 16, borderRadius: radius.md, minHeight: 48 },
  empty: { alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.md, margin: space.lg, overflow: 'hidden', borderRadius: radius.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
});
