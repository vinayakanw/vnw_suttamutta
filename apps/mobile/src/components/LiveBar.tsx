import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useConnectivity } from '../state/connectivity';
import { useFeed } from '../state/feed';
import { useSettings, useT, useTheme } from '../state/settings';
import { getDistrict, districtName } from '../data/regions';
import { timeAgo } from '../lib/time';
import { dateline } from '../lib/dates';
import { space, radius } from '../theme/tokens';
import type { Scope } from '../types';
import { IconButton } from './ui';
import { BrandMark } from './BrandMark';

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

/** Top bar: wordmark with the Karnataka-coloured dot, a quiet dateline, and the filters button. */
export function TopBar({ onFilters, filtersActive }: { onFilters: () => void; filtersActive: boolean }) {
  const c = useTheme();
  const t = useT();
  const { language } = useSettings();
  return (
    <View style={styles.titleRow}>
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[styles.title, { color: c.text }]}>Suttamutta</Text>
          <View style={{ marginTop: 5 }}><BrandMark width={22} /></View>
        </View>
        <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '600', marginTop: 1 }}>{dateline(language)}</Text>
      </View>
      <IconButton icon="options-outline" label={t('filters')} onPress={onFilters} badge={filtersActive} size={26} />
    </View>
  );
}

/** Location + honest freshness: LIVE (with age), offline (with age of saved data), or back online. */
export function LiveBar({ onPickDistrict }: { onPickDistrict: () => void }) {
  const c = useTheme();
  const t = useT();
  const { district, language } = useSettings();
  const { online, justReconnected } = useConnectivity();
  const { lastSyncAt, serverStatus } = useFeed();
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(id); }, []);

  const place = districtName(getDistrict(district), language);
  const age = lastSyncAt ? timeAgo(new Date(lastSyncAt).toISOString(), language) : '';
  const degraded = serverStatus === 'stale';

  let tone = c.live, text = `${t('live')}${age ? ' · ' + age : ''}`, icon: 'cloud-offline-outline' | 'checkmark-circle' | 'warning-outline' | null = null;
  if (!online) { tone = c.textMuted; text = `${t('offline')}${age ? ' · ' + age : ''}`; icon = 'cloud-offline-outline'; }
  else if (justReconnected) { tone = c.live; text = t('backOnline'); icon = 'checkmark-circle'; }
  else if (degraded) { tone = c.accent; text = t('updatedAgo', { t: age || '…' }); icon = 'warning-outline'; }

  return (
    <View style={styles.row}>
      <Pressable onPress={onPickDistrict} accessibilityRole="button" accessibilityLabel={place} style={[styles.place, { borderColor: c.border, backgroundColor: c.surface }]}>
        <Ionicons name="location" size={15} color={c.brand} />
        <Text style={{ color: c.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>{place}</Text>
        <Ionicons name="chevron-down" size={14} color={c.textMuted} />
      </Pressable>
      <View style={{ flex: 1 }} />
      <View style={styles.live} accessibilityLabel={text} accessibilityLiveRegion="polite">
        {icon ? <Ionicons name={icon} size={15} color={tone} /> : <PulseDot color={tone} />}
        <Text style={{ color: tone, fontSize: 12.5, fontWeight: '800' }}>{text}</Text>
      </View>
    </View>
  );
}

/** Floating "↑ 5 NEW STORIES" bar: new stories wait here instead of shoving the feed under your thumb. */
export function NewPill({ count, onPress, top = 8 }: { count: number; onPress: () => void; top?: number }) {
  const c = useTheme();
  const t = useT();
  const y = useRef(new Animated.Value(-60)).current;
  useEffect(() => { Animated.spring(y, { toValue: count > 0 ? 0 : -60, friction: 8, useNativeDriver: true }).start(); }, [count, y]);
  if (count === 0) return null;
  return (
    <Animated.View style={[styles.pillWrap, { top, transform: [{ translateY: y }] }]} pointerEvents="box-none">
      <Pressable onPress={onPress} accessibilityRole="button" style={[styles.pill, { backgroundColor: c.brand }]}>
        <Ionicons name="arrow-up" size={15} color={c.onBrand} />
        <Text style={{ color: c.onBrand, fontWeight: '800', fontSize: 13.5 }}>{count === 1 ? t('newStory') : t('newStories', { n: count })}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function ScopeTabs({ scope, onChange, hasDistrict, dark = false, hint }: { scope: Scope; onChange: (s: Scope) => void; hasDistrict: boolean; dark?: boolean; hint?: string }) {
  const c = useTheme();
  const t = useT();
  const items: { id: Scope; label: string }[] = [
    ...(hasDistrict ? [{ id: 'district' as Scope, label: t('scopeDistrict') }, { id: 'nearby' as Scope, label: t('scopeNearby') }] : []),
    { id: 'state', label: t('scopeState') }, { id: 'india', label: t('scopeIndia') },
  ];
  return (
    <View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {items.map((i) => {
          const active = scope === i.id;
          const fg = dark ? '#fff' : active ? c.text : c.textFaint;
          return (
            <Pressable key={i.id} onPress={() => onChange(i.id)} accessibilityRole="tab" accessibilityState={{ selected: active }} style={styles.tab}>
              <Text style={{ color: fg, fontSize: 14.5, fontWeight: active ? '800' : '600', opacity: dark && !active ? 0.7 : 1 }}>{i.label}</Text>
              <View style={{ height: 3, borderRadius: 2, marginTop: 4, backgroundColor: active ? (dark ? '#fff' : c.brand) : 'transparent' }} />
            </Pressable>
          );
        })}
      </View>
      {hint ? <Text style={{ color: dark ? 'rgba(255,255,255,0.75)' : c.textMuted, fontSize: 12.5, paddingHorizontal: space.lg, paddingTop: 6, paddingBottom: 8 }}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.sm },
  title: { fontSize: 28, fontWeight: '900', letterSpacing: -0.9 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.md },
  place: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2, maxWidth: 220 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 20 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 11, borderRadius: radius.md, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  tabs: { flexDirection: 'row', gap: space.lg, paddingHorizontal: space.lg },
  tab: { paddingTop: 8 },
});
