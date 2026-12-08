import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Story } from '../types';
import { useSettings, useT, useTheme } from '../state/settings';
import { timeAgo } from '../lib/time';
import { openOriginal } from '../lib/native';
import { Avatar, Sheet } from './ui';
import { space } from '../theme/tokens';

/** "Cross-check": the same story as reported by other outlets, so readers can compare before trusting or sharing. */
export function SourcesSheet({ story, onClose }: { story: Story | null; onClose: () => void }) {
  const c = useTheme();
  const t = useT();
  const { language } = useSettings();
  if (!story) return <Sheet visible={false} onClose={onClose}><View /></Sheet>;
  const rows = [{ name: story.source.name, url: story.url, title: story.title, publishedAt: story.publishedAt as string | null, primary: true }, ...story.coverage.sources.map((s) => ({ ...s, primary: false }))];
  return (
    <Sheet visible onClose={onClose} title={t('crossCheck')}>
      <Text style={{ color: c.textMuted, fontSize: 13.5, lineHeight: 19, marginBottom: space.md }}>{t('crossCheckHint')}</Text>
      <ScrollView showsVerticalScrollIndicator={false}>
        {rows.map((r) => (
          <Pressable key={r.name + r.url} onPress={() => openOriginal(r.url)} accessibilityRole="link" style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: c.border, alignItems: 'center' }}>
            <Avatar name={r.name} size={34} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '800', fontSize: 14 }}>{r.name}{r.primary ? '  (original)' : ''}</Text>
              <Text style={{ color: c.textMuted, fontSize: 13.5, lineHeight: 19 }} numberOfLines={2}>{r.title}</Text>
              {r.publishedAt ? <Text style={{ color: c.textFaint, fontSize: 12, marginTop: 2 }}>{timeAgo(r.publishedAt, language)}</Text> : null}
            </View>
            <Ionicons name="open-outline" size={18} color={c.textMuted} />
          </Pressable>
        ))}
      </ScrollView>
      {story.coverage.count > 1 ? <Text style={{ color: c.textFaint, fontSize: 12, marginTop: space.sm }}>{t('firstReported', { t: timeAgo(story.coverage.firstReportedAt, language) })}</Text> : null}
    </Sheet>
  );
}
