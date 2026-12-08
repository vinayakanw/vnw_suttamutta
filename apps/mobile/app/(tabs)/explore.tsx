import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Story } from '../../src/types';
import { api } from '../../src/lib/api';
import { filterStories, mergeStories } from '../../src/lib/merge';
import { rankImportant } from '../../src/lib/importance';
import { CATEGORY_LIST } from '../../src/lib/categories';
import { timeAgo } from '../../src/lib/time';
import { districtsByDivision } from '../../src/data/regions';
import { useConnectivity } from '../../src/state/connectivity';
import { useFeed } from '../../src/state/feed';
import { useLibrary } from '../../src/state/library';
import { useSettings, useT, useTheme } from '../../src/state/settings';
import { Chip, EmptyState, Kicker, ScreenTitle } from '../../src/components/ui';
import { Column } from '../../src/components/Column';
import { font, space, radius } from '../../src/theme/tokens';

function Row({ story, onPress, rank, children }: { story: Story; onPress: () => void; rank?: number; children?: React.ReactNode }) {
  const c = useTheme();
  const { language } = useSettings();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.result, { borderColor: c.border }]}>
      {rank ? <Text style={{ color: c.text, fontFamily: font.serif, fontSize: 26, fontWeight: '900', width: 30 }}>{rank}</Text> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', lineHeight: 23, fontFamily: story.language === 'kn' ? undefined : font.serif }} numberOfLines={3}>{story.title}</Text>
        <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 4 }}>{story.source.name} · {timeAgo(story.publishedAt, language)}</Text>
        {children}
      </View>
    </Pressable>
  );
}

export default function ExploreScreen() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const { district, language, filters, update } = useSettings();
  const { online } = useConnectivity();
  const { stories } = useFeed();
  const { saved } = useLibrary();
  const [q, setQ] = useState('');
  const [remote, setRemote] = useState<Story[]>([]);
  const query = q.trim();

  useEffect(() => {
    setRemote([]);
    if (query.length < 2 || !online) return;
    let live = true;
    const id = setTimeout(async () => {
      try { const r = await api.feed({ district, scope: 'state', lang: filters.lang, windowHours: 168, q: query, limit: 30 }); if (live) setRemote(r.items); }
      catch { /* offline or failing: local results stay */ }
    }, 400);
    return () => { live = false; clearTimeout(id); };
  }, [query, online, district, filters.lang]);

  const results = useMemo(() => {
    if (query.length < 2) return [];
    const local = filterStories(mergeStories(stories, saved), { category: null, windowHours: 168, sources: [], sort: 'latest', lang: 'all', q: query });
    return mergeStories(local, remote);
  }, [query, stories, saved, remote]);

  const trending = useMemo(() => rankImportant(stories, { districtId: district, hours: 24, limit: 8 }), [stories, district]);
  const open = (s: Story) => router.push({ pathname: '/story/[id]', params: { id: s.id } });

  const browse = (
    <View>
      {trending.length ? (
        <View style={{ marginTop: space.lg }}>
          <Kicker color={c.text} style={{ marginBottom: 4 }}>{t('trending')}</Kicker>
          <View style={{ height: 2, backgroundColor: c.border }} />
          {trending.map((r, i) => <Row key={r.story.id} story={r.story} rank={i + 1} onPress={() => open(r.story)} />)}
        </View>
      ) : null}
      <Kicker color={c.text} style={{ marginTop: space.xl, marginBottom: 4 }}>{t('categories')}</Kicker>
      <View style={{ height: 2, backgroundColor: c.border, marginBottom: space.md }} />
      <View style={styles.wrap}>
        {CATEGORY_LIST.map((cat) => <Chip key={cat.id} label={cat[language]} onPress={() => router.push({ pathname: '/reels', params: { category: cat.id } })} />)}
      </View>
      <Kicker color={c.text} style={{ marginTop: space.xl, marginBottom: 4 }}>{t('districts')}</Kicker>
      <View style={{ height: 2, backgroundColor: c.border }} />
      {districtsByDivision().map((g) => (
        <View key={g.division.id} style={{ marginTop: space.md }}>
          <Kicker style={{ marginBottom: 8 }}>{language === 'kn' ? g.division.nameKn : g.division.name}</Kicker>
          <View style={styles.wrap}>
            {g.districts.map((d) => (
              <Chip key={d.id} small label={language === 'kn' ? d.nameKn : d.name} active={district === d.id}
                onPress={() => { update({ district: d.id, scope: 'district' }); router.navigate('/'); }} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Column>
        <ScreenTitle>{t('tabExplore')}</ScreenTitle>
        <View style={[styles.search, { borderColor: c.border, backgroundColor: c.surface }]}>
          <Ionicons name="search" size={19} color={c.text} />
          <TextInput value={q} onChangeText={setQ} placeholder={t('searchPlaceholder')} placeholderTextColor={c.textFaint} returnKeyType="search" autoCorrect={false}
            style={{ flex: 1, color: c.text, fontSize: 16, paddingVertical: 11 }} accessibilityLabel={t('searchPlaceholder')} />
          {q ? <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel={t('close')}><Ionicons name="close" size={19} color={c.textMuted} /></Pressable> : null}
        </View>
        {!online && query ? <Text style={{ color: c.textMuted, fontSize: 12.5, paddingHorizontal: space.lg, paddingBottom: 6 }}>{t('searchHint')}</Text> : null}
        <FlatList
          data={query.length >= 2 ? results : []}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <Row story={item} onPress={() => open(item)} />}
          ListHeaderComponent={query.length >= 2 ? undefined : browse}
          ListEmptyComponent={query.length >= 2 ? <EmptyState icon="search" title={t('noStories')} hint={t('noStoriesHint')} /> : undefined}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl }}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}
        />
      </Column>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: space.lg, marginVertical: space.sm, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  result: { flexDirection: 'row', gap: 10, paddingVertical: 14, borderBottomWidth: 1, alignItems: 'flex-start' },
});
