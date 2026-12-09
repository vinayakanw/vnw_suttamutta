import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { CategoryId, Scope, Story } from '../../src/types';
import { useFeed, useVisibleStories } from '../../src/state/feed';
import { DEFAULT_FILTERS, useSettings, useT } from '../../src/state/settings';
import { ReelCard } from '../../src/components/ReelCard';
import { NewPill, ScopeTabs } from '../../src/components/LiveBar';
import { FilterSheet } from '../../src/components/FilterSheet';
import { IconButton, PrimaryButton } from '../../src/components/ui';
import { Column } from '../../src/components/Column';
import { label } from '../../src/theme/tokens';
import { CATEGORY_LIST } from '../../src/lib/categories';
import { timeAgo } from '../../src/lib/time';
import { rememberStory } from '../../src/lib/storyCache';
import { scopeHint } from '../../src/lib/scopeHint';

type Item = Story | { id: '__end__'; end: true };
const isEnd = (i: Item): i is { id: '__end__'; end: true } => (i as any).end === true;

export default function ReelsScreen() {
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { category } = useLocalSearchParams<{ category?: string }>();
  const { district, language, filters, update } = useSettings();
  const feed = useFeed();
  const activeCategory = (category as CategoryId | undefined) ?? filters.category ?? undefined;
  const stories = useVisibleStories({ category: activeCategory ?? null });
  const listRef = useRef<FlatList<Item>>(null);
  const [height, setHeight] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  // Which reel is on screen decides which video plays (stable refs: FlatList requires them).
  const viewCfg = useRef({ itemVisiblePercentThreshold: 70 }).current;
  const onViewable = useRef(({ viewableItems }: any) => { const v = viewableItems.find((x: any) => x.isViewable && x.item && !x.item.end); if (v) setActiveId(v.item.id); }).current;

  const openStory = useCallback((s: Story) => { rememberStory(s); router.push({ pathname: '/story/[id]', params: { id: s.id } }); }, [router]);
  const data = useMemo<Item[]>(() => [...stories, { id: '__end__', end: true }], [stories]);
  const keyExtractor = useCallback((i: Item) => i.id, []);
  const activeIdx = activeId ? stories.findIndex((s) => s.id === activeId) : 0;
  const safeIdx = activeIdx >= 0 ? activeIdx : 0;
  const activeStoryId = stories[safeIdx]?.id;
  const nextStoryId = stories[safeIdx + 1]?.id;
  const topInset = insets.top + 82;
  const catLabel = activeCategory ? CATEGORY_LIST.find((c) => c.id === activeCategory)?.[language] : null;
  const dirty = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  const showPending = () => { feed.applyPending(); listRef.current?.scrollToOffset({ offset: 0, animated: true }); };

  return (
    <View style={styles.root}>
      <Column max={520} style={{ backgroundColor: '#000' }}>
      <View style={{ flex: 1 }} onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}>
      {height > 0 ? (
        <FlatList
          ref={listRef}
          data={data}
          keyExtractor={keyExtractor}
          renderItem={({ item }) => isEnd(item) ? (
            <View style={{ height, backgroundColor: '#0C0C0C', alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }}>
              <Ionicons name="checkmark-outline" size={52} color="#fff" />
              <Text style={styles.endTitle}>{t('caughtUp')}</Text>
              <Text style={styles.endHint}>{t('caughtUpHint')}</Text>
              {feed.lastSyncAt ? <Text style={[styles.endHint, { fontSize: 12.5 }]}>{t('updatedAgo', { t: timeAgo(new Date(feed.lastSyncAt).toISOString(), language) })}</Text> : null}
              <PrimaryButton label={t('refresh')} icon="refresh" onPress={() => { feed.refresh(); listRef.current?.scrollToOffset({ offset: 0, animated: true }); }} />
            </View>
          ) : <ReelCard story={item} height={height} active={item.id === activeStoryId} preload={item.id === nextStoryId} topInset={topInset} onOpen={openStory} />}
          pagingEnabled
          onViewableItemsChanged={onViewable}
          viewabilityConfig={viewCfg}
          snapToInterval={height}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          onEndReached={feed.hasMore ? feed.loadMore : undefined}
          onEndReachedThreshold={1.5}
        />
      ) : null}

      {/* Top overlay */}
      <View style={[styles.top, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <View style={styles.topRow} pointerEvents="box-none">
          <ScopeTabs spread style={{ flex: 1 }} scope={feed.scope} onChange={(s: Scope) => update({ scope: s })} hasDistrict={!!district} dark hint={scopeHint(feed.scope, district, language)} />
          <IconButton icon="options-outline" label={t('filters')} onPress={() => setFilterOpen(true)} color="#fff" badge={dirty} />
        </View>
        {catLabel ? (
          <Pressable onPress={() => router.setParams({ category: undefined })} style={styles.catChip} accessibilityRole="button">
            <Text style={[label, { color: '#fff' }]}>{catLabel}</Text>
            <Ionicons name="close" size={14} color="#fff" />
          </Pressable>
        ) : null}
      </View>
      <NewPill count={feed.pendingCount} onPress={showPending} top={insets.top + 78} />

      </View>
      </Column>
      <FilterSheet visible={filterOpen} onClose={() => setFilterOpen(false)} stories={feed.stories} resultCount={stories.length} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 10 },
  catChip: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginLeft: 16, marginTop: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  endTitle: { color: '#fff', fontSize: 26, fontWeight: '800', textAlign: 'center', fontFamily: 'Georgia' },
  endHint: { color: 'rgba(255,255,255,0.75)', fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 300 },
});
