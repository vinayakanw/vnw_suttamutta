import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useConnectivity } from '../state/connectivity';
import { useFeed } from '../state/feed';
import { useSettings, useT, useTheme } from '../state/settings';
import { getDistrict, districtName } from '../data/regions';
import { timeAgo } from '../lib/time';
import { dateline } from '../lib/dates';
import { space, radius, flag } from '../theme/tokens';
import type { Scope } from '../types';
import { IconButton } from './ui';

function PulseDot({ color }: { color: string }) {
  const o = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(o, { toValue: 0.25, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(o, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [o]);
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, opacity: o }} />;
}

/** Constant Kannada masthead with the Karnataka two-band underline. */
export function BrandWordmark({ size = 23 }: { size?: number }) {
  const c = useTheme();
  return (
    <View style={styles.brandWrap}>
      <Text style={[styles.title, { color: c.text, fontSize: size }]} numberOfLines={1}>ಸುತ್ತಮುತ್ತ</Text>
      <View style={styles.brandLine} accessibilityElementsHidden>
        <View style={{ flex: 1, backgroundColor: flag.yellow }} />
        <View style={{ flex: 1, backgroundColor: flag.red }} />
      </View>
    </View>
  );
}

/** Top bar: constant Kannada masthead, district selector, and filters button in one row. */
export function TopBar({ onFilters, filtersActive, onPickDistrict }: { onFilters: () => void; filtersActive: boolean; onPickDistrict: () => void }) {
  const c = useTheme();
  const t = useT();
  const { district, language } = useSettings();
  const place = districtName(getDistrict(district), language);
  return (
    <View style={styles.titleRow}>
      <BrandWordmark />
      <View style={styles.actions}>
        <Pressable onPress={onPickDistrict} accessibilityRole="button" accessibilityLabel={place} style={({ pressed }) => [styles.place, { borderColor: c.border, backgroundColor: c.surface }, pressed && { opacity: 0.7 }]}>
          <Ionicons name="location" size={14} color={c.brand} />
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 13.5, flexShrink: 1 }} numberOfLines={1}>{place}</Text>
          <Ionicons name="chevron-down" size={13} color={c.textMuted} />
        </Pressable>
        <IconButton icon="options-outline" label={t('filters')} onPress={onFilters} badge={filtersActive} size={24} />
      </View>
    </View>
  );
}

/** Sub-bar below the header: dateline on the left and live/offline freshness indicator on the right. */
export function LiveBar() {
  const c = useTheme();
  const t = useT();
  const { language } = useSettings();
  const { online, justReconnected } = useConnectivity();
  const { lastSyncAt, serverStatus } = useFeed();
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(id); }, []);

  const age = lastSyncAt ? timeAgo(new Date(lastSyncAt).toISOString(), language) : '';
  const degraded = serverStatus === 'stale';

  let tone = c.live, text = `${t('live')}${age ? ' · ' + age : ''}`, icon: 'cloud-offline-outline' | 'checkmark-circle' | 'warning-outline' | null = null;
  if (!online) { tone = c.textMuted; text = `${t('offline')}${age ? ' · ' + age : ''}`; icon = 'cloud-offline-outline'; }
  else if (justReconnected) { tone = c.live; text = t('backOnline'); icon = 'checkmark-circle'; }
  else if (degraded) { tone = c.accent; text = t('updatedAgo', { t: age || '…' }); icon = 'warning-outline'; }

  return (
    <View style={styles.row}>
      <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>{dateline(language)}</Text>
      <View style={styles.live} accessibilityLabel={text} accessibilityLiveRegion="polite">
        {icon ? <Ionicons name={icon} size={14} color={tone} /> : <PulseDot color={tone} />}
        <Text style={{ color: tone, fontSize: 12.5, fontWeight: '800' }}>{text}</Text>
      </View>
    </View>
  );
}

const PILL_AUTO_HIDE_MS = 10_000;

/** Floating "↑ 5 NEW STORIES" bar: auto-hides after 10s or when closed, and refreshes when more arrive. */
export function NewPill({ count, onPress, top = 8 }: { count: number; onPress: () => void; top?: number }) {
  const c = useTheme();
  const t = useT();
  const [hidden, setHidden] = useState(false);
  const prevCount = useRef(0);
  const y = useRef(new Animated.Value(-60)).current;

  useEffect(() => {
    if (count > 0 && count !== prevCount.current) setHidden(false);
    prevCount.current = count;
  }, [count]);

  const visible = count > 0 && !hidden;

  useEffect(() => {
    Animated.spring(y, { toValue: visible ? 0 : -60, friction: 8, useNativeDriver: true }).start();
  }, [visible, y]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setHidden(true), PILL_AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [visible, count]);

  if (!visible) return null;
  return (
    <Animated.View style={[styles.pillWrap, { top, transform: [{ translateY: y }] }]} pointerEvents="box-none">
      <View style={[styles.pill, { backgroundColor: c.brand }]}>
        <Pressable onPress={onPress} accessibilityRole="button" style={styles.pillMain}>
          <Ionicons name="arrow-up" size={15} color={c.onBrand} />
          <Text style={{ color: c.onBrand, fontWeight: '800', fontSize: 13.5 }}>{count === 1 ? t('newStory') : t('newStories', { n: count })}</Text>
        </Pressable>
        <Pressable onPress={() => setHidden(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')} style={styles.pillClose}>
          <Ionicons name="close" size={15} color={c.onBrand} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

export function ScopeTabs({ scope, onChange, hasDistrict, dark = false, hint, spread = false, style }: { scope: Scope; onChange: (s: Scope) => void; hasDistrict: boolean; dark?: boolean; hint?: string; spread?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const t = useT();
  const items: { id: Scope; label: string }[] = [
    ...(hasDistrict ? [{ id: 'district' as Scope, label: t('scopeDistrict') }, { id: 'nearby' as Scope, label: t('scopeNearby') }] : []),
    { id: 'state', label: t('scopeState') }, { id: 'india', label: t('scopeIndia') },
  ];
  return (
    <View style={style}>
      <View style={[styles.tabs, spread && styles.tabsSpread]} accessibilityRole="tablist">
        {items.map((i) => {
          const active = scope === i.id;
          const fg = dark ? '#fff' : active ? c.text : c.textFaint;
          return (
            <Pressable key={i.id} onPress={() => onChange(i.id)} accessibilityRole="tab" accessibilityState={{ selected: active }} style={({ pressed }) => [styles.tab, spread && styles.tabSpread, pressed && { opacity: 0.65 }]}>
              <Text style={{ color: fg, fontSize: 14.5, fontWeight: active ? '800' : '600', opacity: dark && !active ? 0.7 : 1, textAlign: spread ? 'center' : 'left' }} numberOfLines={1}>{i.label}</Text>
              <View style={{ height: 3, borderRadius: 2, marginTop: 4, width: spread ? '68%' : undefined, backgroundColor: active ? (dark ? '#fff' : c.brand) : 'transparent' }} />
            </Pressable>
          );
        })}
      </View>
      {hint ? <Text style={{ color: dark ? 'rgba(255,255,255,0.75)' : c.textMuted, fontSize: 12.5, paddingHorizontal: space.lg, paddingTop: 6, paddingBottom: 8 }}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm },
  brandWrap: { alignSelf: 'flex-start', flexShrink: 0 },
  title: { fontSize: 23, fontWeight: '900' },
  brandLine: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 3, width: '100%' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: 6, paddingBottom: space.md, gap: space.sm },
  place: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2, flexShrink: 1, maxWidth: 185 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 20 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 10, paddingVertical: 9, borderRadius: radius.md, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  pillMain: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  pillClose: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', gap: space.lg, paddingHorizontal: space.lg },
  tabsSpread: { gap: 0, justifyContent: 'space-between' },
  tab: { paddingTop: 8 },
  tabSpread: { flex: 1, alignItems: 'center' },
});
