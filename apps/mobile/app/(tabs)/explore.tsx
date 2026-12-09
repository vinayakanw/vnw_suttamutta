import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Story } from '../../src/types';
import { api } from '../../src/lib/api';
import { filterStories, mergeStories } from '../../src/lib/merge';
import { rankImportant } from '../../src/lib/importance';
import { CATEGORY_LIST, categoryLabel } from '../../src/lib/categories';
import { rememberStory } from '../../src/lib/storyCache';
import { timeAgo } from '../../src/lib/time';
import { districts, districtsByDivision, getDistrict } from '../../src/data/regions';
import { useConnectivity } from '../../src/state/connectivity';
import { useFeed } from '../../src/state/feed';
import { useLibrary } from '../../src/state/library';
import { useFs, useSettings, useT, useTheme } from '../../src/state/settings';
import { Chip, EmptyState, Kicker, SafeThumb, ScreenTitle } from '../../src/components/ui';
import { Column } from '../../src/components/Column';
import { font, space, radius } from '../../src/theme/tokens';

const Row = memo(function Row({ story, onPress, rank }: { story: Story; onPress: () => void; rank?: number }) {
  const c = useTheme();
  const fs = useFs();
  const { language, dataSaver } = useSettings();
  const place = getDistrict(story.geo.districtIds[0]);
  const meta = `${categoryLabel(story.category, language)}${place ? ` · ${language === 'kn' ? place.nameKn : place.name}` : ''}`;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.result, { borderColor: c.border }, pressed && { opacity: 0.7 }]}>
      {rank ? <Text style={{ color: rank <= 3 ? c.brand : c.textFaint, fontFamily: font.serif, fontSize: 24, fontWeight: '900', width: 28 }}>{rank}</Text> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase', marginBottom: 3 }} numberOfLines={1}>{meta}</Text>
        <Text style={{ color: c.text, fontSize: fs(16.5), fontWeight: '800', lineHeight: fs(22), fontFamily: story.language === 'kn' ? undefined : font.serif }} numberOfLines={3}>{story.title}</Text>
        <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 5 }} numberOfLines={1}>
          {story.source.name} · {timeAgo(story.publishedAt, language)}
        </Text>
      </View>
      {story.image && !dataSaver ? <SafeThumb uri={story.image} style={[styles.thumb, { backgroundColor: c.surfaceAlt }]} /> : null}
    </Pressable>
  );
});

export default function ExploreScreen() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const { district, language, filters, mutedSources, update } = useSettings();
  const { online } = useConnectivity();
  const { stories } = useFeed();
  const { saved } = useLibrary();
  const [q, setQ] = useState('');
  const [remote, setRemote] = useState<Story[]>([]);
  const [searching, setSearching] = useState(false);
  const [remoteTrending, setRemoteTrending] = useState<Story[]>([]);
  const query = q.trim();

  useEffect(() => {
    if (!online) return;
    let live = true;
    api.trending(district, filters.lang, 8)
      .then((r) => { if (live) setRemoteTrending(r.items.map((x) => x.story)); })
      .catch(() => { /* offline or unavailable: local trending stays */ });
    return () => { live = false; };
  }, [online, district, filters.lang]);

  useEffect(() => {
    setRemote([]);
    if (query.length < 2 || !online) { setSearching(false); return; }
    let live = true;
    setSearching(true);
    const id = setTimeout(async () => {
      try {
        const res = await Promise.allSettled([
          api.feed({ district, scope: 'state', lang: filters.lang, windowHours: 168, q: query, limit: 25 }),
          api.feed({ district: null, scope: 'india', lang: filters.lang, windowHours: 168, q: query, limit: 15 }),
        ]);
        if (!live) return;
        const items = res.flatMap((r) => (r.status === 'fulfilled' ? r.value.items : []));
        setRemote(mergeStories([], items));
      } finally { if (live) setSearching(false); }
    }, 350);
    return () => { live = false; clearTimeout(id); };
  }, [query, online, district, filters.lang]);

  const matchingDistricts = useMemo(() => {
    if (query.length < 2) return [];
    const needle = query.toLowerCase();
    return districts.filter((d) =>
      d.name.toLowerCase().includes(needle) ||
      d.nameKn.includes(query) ||
      d.headquarters.name.toLowerCase().includes(needle) ||
      d.headquarters.nameKn.includes(query),
    ).slice(0, 6);
  }, [query]);

  const results = useMemo(() => {
    if (query.length < 2) return [];
    const local = filterStories(mergeStories(stories, saved), { category: null, windowHours: 168, sources: [], sort: 'latest', lang: 'all', q: query, muted: mutedSources });
    const muted = new Set(mutedSources);
    return mergeStories(local, remote.filter((s) => !muted.has(s.source.id)));
  }, [query, stories, saved, remote, mutedSources]);

  const visibleStories = useMemo(() => {
    const muted = new Set(mutedSources);
    return stories.filter((s) => !muted.has(s.source.id));
  }, [stories, mutedSources]);
  const localTrending = useMemo(() => rankImportant(visibleStories, { districtId: district, hours: 24, limit: 8 }).map((r) => r.story), [visibleStories, district]);
  const trending = useMemo(() => {
    const muted = new Set(mutedSources);
    const list = remoteTrending.length ? remoteTrending.filter((s) => !muted.has(s.source.id)) : localTrending;
    return list.length ? list : localTrending;
  }, [remoteTrending, localTrending, mutedSources]);

  const open = useCallback((s: Story) => {
    rememberStory(s);
    router.push({ pathname: '/story/[id]', params: { id: s.id } });
  }, [router]);

  const selectDistrict = useCallback((id: string) => {
    update({ district: id, scope: 'district' });
    router.navigate('/');
  }, [update, router]);

  const browse = useMemo(() => (
    <View>
      {trending.length ? (
        <View style={{ marginTop: space.lg }}>
          <Kicker color={c.text} style={{ marginBottom: 4 }}>{t('trending')}</Kicker>
          <View style={{ height: 2, backgroundColor: c.border }} />
          {trending.map((s, i) => <Row key={s.id} story={s} rank={i + 1} onPress={() => open(s)} />)}
        </View>
      ) : null}
      <Kicker color={c.text} style={{ marginTop: space.xl, marginBottom: 4 }}>{t('categories')}</Kicker>
      <View style={{ height: 2, backgroundColor: c.border, marginBottom: space.md }} />
      <View style={styles.wrap}>
        {CATEGORY_LIST.map((cat) => <Chip key={cat.id} icon={cat.icon} label={cat[language]} onPress={() => router.push({ pathname: '/reels', params: { category: cat.id } })} />)}
      </View>
      <Kicker color={c.text} style={{ marginTop: space.xl, marginBottom: 4 }}>{t('districts')}</Kicker>
      <View style={{ height: 2, backgroundColor: c.border }} />
      {districtsByDivision().map((g) => (
        <View key={g.division.id} style={{ marginTop: space.md }}>
          <Kicker style={{ marginBottom: 8 }}>{language === 'kn' ? g.division.nameKn : g.division.name}</Kicker>
          <View style={styles.wrap}>
            {g.districts.map((d) => (
              <Chip key={d.id} small icon={district === d.id ? 'location' : undefined} label={language === 'kn' ? d.nameKn : d.name} active={district === d.id}
                onPress={() => selectDistrict(d.id)} />
            ))}
          </View>
        </View>
      ))}
    </View>
  ), [trending, c, t, open, language, router, district, selectDistrict]);

  const searchHeader = useMemo(() => (
    matchingDistricts.length ? (
      <View style={{ paddingTop: space.sm, paddingBottom: space.md, borderBottomWidth: 1, borderColor: c.border }}>
        <Kicker style={{ marginBottom: 8 }}>{t('districts')}</Kicker>
        <View style={styles.wrap}>
          {matchingDistricts.map((d) => (
            <Chip key={d.id} small icon="location" label={language === 'kn' ? d.nameKn : d.name} active={district === d.id} onPress={() => selectDistrict(d.id)} />
          ))}
        </View>
      </View>
    ) : undefined
  ), [matchingDistricts, c.border, t, language, district, selectDistrict]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Column>
        <ScreenTitle>{t('tabExplore')}</ScreenTitle>
        <View style={[styles.search, { borderColor: c.border, backgroundColor: c.surface }]}>
          <Ionicons name="search" size={19} color={c.text} />
          <TextInput value={q} onChangeText={setQ} placeholder={t('searchPlaceholder')} placeholderTextColor={c.textFaint} returnKeyType="search" autoCorrect={false}
            style={{ flex: 1, color: c.text, fontSize: 16, paddingVertical: 11 }} accessibilityLabel={t('searchPlaceholder')} />
          {searching ? <ActivityIndicator size="small" color={c.brand} /> : null}
          {q ? <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel={t('close')}><Ionicons name="close" size={19} color={c.textMuted} /></Pressable> : null}
        </View>
        {!online && query ? <Text style={{ color: c.textMuted, fontSize: 12.5, paddingHorizontal: space.lg, paddingBottom: 6 }}>{t('searchHint')}</Text> : null}
        <FlatList
          data={query.length >= 2 ? results : []}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <Row story={item} onPress={() => open(item)} />}
          ListHeaderComponent={query.length >= 2 ? searchHeader : browse}
          ListEmptyComponent={query.length >= 2 && !searching && !matchingDistricts.length ? <EmptyState icon="search" title={t('noStories')} hint={t('noStoriesHint')} /> : undefined}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl }}
          removeClippedSubviews={Platform.OS === 'android'}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}
        />
      </Column>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: space.lg, marginVertical: space.sm, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  result: { flexDirection: 'row', gap: 12, paddingVertical: 14, borderBottomWidth: 1, alignItems: 'center' },
  thumb: { width: 68, height: 68, borderRadius: radius.sm },
});
