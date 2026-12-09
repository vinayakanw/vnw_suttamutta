import React, { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Story } from '../types';
import { findAlert } from '../lib/insights';
import { rankImportant } from '../lib/importance';
import { shareBriefing } from '../lib/native';
import { timeAgo } from '../lib/time';
import { useFs, useSettings, useT, useTheme } from '../state/settings';
import { districtName, getDistrict } from '../data/regions';
import { font, radius, space } from '../theme/tokens';
import { StoryCover } from './StoryCover';
import { SafeThumb } from './ui';

/** "Must-know today": the biggest stories of the last 24 hours. One lead with its photo, then compact rows. Just headline, source and time. */
export const Briefing = memo(function Briefing({ stories, onOpen }: { stories: Story[]; onOpen: (s: Story) => void }) {
  const t = useT();
  const c = useTheme();
  const fs = useFs();
  const { language, district, dataSaver } = useSettings();
  const ranked = rankImportant(stories, { districtId: district, hours: 24, limit: 3 }).filter((r) => r.reasons.length > 0 || r.score > 6);
  if (ranked.length < 2) return null;
  const place = districtName(getDistrict(district), language);
  const [lead, ...rest] = ranked.map((r) => r.story);
  const serif = (s: Story) => (s.language === 'kn' ? undefined : font.serif);
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }}>{t('mustKnow')}</Text>
          <Text style={{ color: c.textMuted, fontSize: 12.5, marginTop: 1 }}>{t('mustKnowHint')}</Text>
        </View>
        <Pressable onPress={() => shareBriefing(`${t('mustKnow')} · ${place}`, ranked.map((r) => r.story))} accessibilityRole="button" accessibilityLabel={t('shareBriefing')} hitSlop={10}>
          <Text style={{ color: c.brand, fontSize: 13.5, fontWeight: '800' }}>{t('share')}</Text>
        </Pressable>
      </View>

      <Pressable onPress={() => onOpen(lead)} accessibilityRole="button" accessibilityLabel={lead.title} style={styles.lead}>
        {lead.image && !dataSaver ? <StoryCover story={lead} style={{ aspectRatio: 1.6, borderRadius: radius.sm }} /> : null}
        <Text style={{ color: c.text, fontSize: fs(19), lineHeight: fs(25), fontWeight: '800', marginTop: lead.image && !dataSaver ? 10 : 0, fontFamily: serif(lead) }}>{lead.title}</Text>
        <Text style={{ color: c.textMuted, fontSize: 12.5, marginTop: 5 }}>{lead.source.name} · {timeAgo(lead.publishedAt, language)}</Text>
      </Pressable>

      {rest.map((s) => (
        <Pressable key={s.id} onPress={() => onOpen(s)} accessibilityRole="button" accessibilityLabel={s.title} style={[styles.row, { borderTopColor: c.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontSize: fs(15.5), lineHeight: fs(21), fontWeight: '700', fontFamily: serif(s) }} numberOfLines={3}>{s.title}</Text>
            <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 4 }}>{s.source.name} · {timeAgo(s.publishedAt, language)}</Text>
          </View>
          {s.image && !dataSaver ? <SafeThumb uri={s.image} style={[styles.thumb, { backgroundColor: c.surfaceAlt }]} /> : null}
        </Pressable>
      ))}
    </View>
  );
});

const ALERT_AUTO_HIDE_MS = 10_000;
const dismissedAlerts = new Set<string>();

/** Heads-up for a fresh weather/safety warning in the user's area: auto-hides after 10s or on close. */
export const AlertBanner = memo(function AlertBanner({ stories, onOpen }: { stories: Story[]; onOpen: (s: Story) => void }) {
  const t = useT();
  const fs = useFs();
  const { language } = useSettings();
  const alert = findAlert(stories);
  const [, setTick] = useState(0);
  const alertId = alert?.id ?? null;
  const dismissed = !alertId || dismissedAlerts.has(alertId);

  const dismiss = useCallback(() => {
    if (!alertId) return;
    dismissedAlerts.add(alertId);
    setTick((n) => n + 1);
  }, [alertId]);

  useEffect(() => {
    if (!alertId || dismissedAlerts.has(alertId)) return;
    const timer = setTimeout(dismiss, ALERT_AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [alertId, dismiss]);

  if (!alert || dismissed) return null;
  return (
    <View style={styles.alert} accessibilityRole="alert">
      <Pressable onPress={() => onOpen(alert)} accessibilityRole="button" accessibilityLabel={alert.title} style={styles.alertBody}>
        <View style={styles.alertIcon}><Ionicons name="warning" size={20} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.alertKicker}>{language === 'kn' ? 'ಎಚ್ಚರಿಕೆ · ಹವಾಮಾನ' : 'HEADS-UP · WEATHER'}</Text>
          <Text style={[styles.alertTitle, { fontSize: fs(15.5), lineHeight: fs(20) }]} numberOfLines={2}>{alert.title}</Text>
          <Text style={styles.alertMeta}>{alert.source.name} · {timeAgo(alert.publishedAt, language)}</Text>
        </View>
      </Pressable>
      <Pressable onPress={dismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')} style={styles.alertClose}>
        <Ionicons name="close" size={18} color="#fff" />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { marginHorizontal: space.lg, marginTop: space.sm, marginBottom: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm },
  lead: { paddingHorizontal: space.lg, paddingBottom: space.md },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: space.lg, paddingVertical: 12, alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth * 2 },
  thumb: { width: 64, height: 64, borderRadius: radius.sm },
  alert: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: space.lg, marginTop: space.sm, padding: 14, borderRadius: radius.md, backgroundColor: '#B3261E' },
  alertBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  alertClose: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  alertIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  alertKicker: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  alertTitle: { color: '#fff', fontSize: 15.5, fontWeight: '800', lineHeight: 20, marginTop: 2 },
  alertMeta: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 3 },
});
