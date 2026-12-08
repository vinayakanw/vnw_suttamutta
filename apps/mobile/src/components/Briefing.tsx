import React, { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Story } from '../types';
import { findAlert } from '../lib/insights';
import { rankImportant } from '../lib/importance';
import { shareBriefing } from '../lib/native';
import { timeAgo } from '../lib/time';
import { useSettings, useT, useTheme } from '../state/settings';
import { districtName, getDistrict } from '../data/regions';
import { font, radius, space } from '../theme/tokens';

/** "Must-know today": the biggest stories of the last 24 hours. One lead with its photo, then compact rows. Just headline, source and time. */
export const Briefing = memo(function Briefing({ stories, onOpen }: { stories: Story[]; onOpen: (s: Story) => void }) {
  const t = useT();
  const c = useTheme();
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
        {lead.image && !dataSaver ? <Image source={{ uri: lead.image }} style={styles.leadImg} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
        <Text style={{ color: c.text, fontSize: 19, lineHeight: 25, fontWeight: '800', marginTop: lead.image && !dataSaver ? 10 : 0, fontFamily: serif(lead) }}>{lead.title}</Text>
        <Text style={{ color: c.textMuted, fontSize: 12.5, marginTop: 5 }}>{lead.source.name} · {timeAgo(lead.publishedAt, language)}</Text>
      </Pressable>

      {rest.map((s) => (
        <Pressable key={s.id} onPress={() => onOpen(s)} accessibilityRole="button" accessibilityLabel={s.title} style={[styles.row, { borderTopColor: c.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontSize: 15.5, lineHeight: 21, fontWeight: '700', fontFamily: serif(s) }} numberOfLines={3}>{s.title}</Text>
            <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 4 }}>{s.source.name} · {timeAgo(s.publishedAt, language)}</Text>
          </View>
          {s.image && !dataSaver ? <Image source={{ uri: s.image }} style={styles.thumb} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
        </Pressable>
      ))}
    </View>
  );
});

/** Heads-up for a fresh weather/safety warning in the user's area: a solid red card. */
export const AlertBanner = memo(function AlertBanner({ stories, onOpen }: { stories: Story[]; onOpen: (s: Story) => void }) {
  const { language } = useSettings();
  const alert = findAlert(stories);
  if (!alert) return null;
  return (
    <Pressable onPress={() => onOpen(alert)} accessibilityRole="button" accessibilityLabel={alert.title} style={styles.alert}>
      <View style={styles.alertIcon}><Ionicons name="warning" size={20} color="#fff" /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.alertKicker}>{language === 'kn' ? 'ಎಚ್ಚರಿಕೆ · ಹವಾಮಾನ' : 'HEADS-UP · WEATHER'}</Text>
        <Text style={styles.alertTitle} numberOfLines={2}>{alert.title}</Text>
        <Text style={styles.alertMeta}>{alert.source.name} · {timeAgo(alert.publishedAt, language)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#fff" />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { marginHorizontal: space.lg, marginTop: space.sm, marginBottom: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm },
  lead: { paddingHorizontal: space.lg, paddingBottom: space.md },
  leadImg: { width: '100%', aspectRatio: 1.9, borderRadius: radius.sm },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: space.lg, paddingVertical: 12, alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth * 2 },
  thumb: { width: 64, height: 64, borderRadius: radius.sm },
  alert: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: space.lg, marginTop: space.sm, padding: 14, borderRadius: radius.md, backgroundColor: '#B3261E' },
  alertIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  alertKicker: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  alertTitle: { color: '#fff', fontSize: 15.5, fontWeight: '800', lineHeight: 20, marginTop: 2 },
  alertMeta: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 3 },
});
