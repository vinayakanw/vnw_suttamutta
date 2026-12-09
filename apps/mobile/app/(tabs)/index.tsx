import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Scope, Story } from '../../src/types';
import { useFeed, useVisibleStories } from '../../src/state/feed';
import { DEFAULT_FILTERS, useSettings, useT, useTheme } from '../../src/state/settings';
import { StoryCard } from '../../src/components/StoryCard';
import { StoriesRail } from '../../src/components/StoriesRail';
import { LiveBar, TopBar, NewPill, ScopeTabs } from '../../src/components/LiveBar';
import { FilterSheet } from '../../src/components/FilterSheet';
import { DistrictSheet } from '../../src/components/DistrictPicker';
import { AlertBanner, Briefing } from '../../src/components/Briefing';
import { Column } from '../../src/components/Column';
import { Chip, EmptyState, PrimaryButton, SkeletonCard } from '../../src/components/ui';
import { useRings } from '../../src/hooks/useRings';
import { CATEGORY_LIST } from '../../src/lib/categories';
import { getDistrict, districtName } from '../../src/data/regions';
import { rememberStory } from '../../src/lib/storyCache';
import { scopeHint } from '../../src/lib/scopeHint';
import { space, radius } from '../../src/theme/tokens';

export default function HomeScreen() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const { district, language, filters, update, setFilters, resetFilters } = useSettings();
  const feed = useFeed();
  const stories = useVisibleStories();
  const listRef = useRef<FlatList<Story>>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [districtOpen, setDistrictOpen] = useState(false);

  const openStory = useCallback((s: Story) => { rememberStory(s); router.push({ pathname: '/story/[id]', params: { id: s.id } }); }, [router]);
  const keyExtractor = useCallback((s: Story) => s.id, []);
  const renderItem = useCallback(({ item, index }: { item: Story; index: number }) => <StoryCard story={item} lead={index === 0} onOpen={openStory} />, [openStory]);
  const openRing = useCallback((key: string) => router.push({ pathname: '/viewer/[ring]', params: { ring: key } }), [router]);
  const rings = useRings(openRing);

  const dirty = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  const setScope = useCallback((s: Scope) => update({ scope: s }), [update]);
  const showPending = useCallback(() => { feed.applyPending(); listRef.current?.scrollToOffset({ offset: 0, animated: true }); }, [feed]);
  const place = districtName(getDistrict(district), language);

  const header = useMemo(() => (
    <View>
      <TopBar onFilters={() => setFilterOpen(true)} filtersActive={dirty} onPickDistrict={() => setDistrictOpen(true)} />
      <LiveBar />
      <AlertBanner stories={stories} onOpen={openStory} />
      <StoriesRail rings={rings} />
      <View style={[styles.tabsWrap, { borderColor: c.border }]}>
        <ScopeTabs spread scope={feed.scope} onChange={setScope} hasDistrict={!!district} hint={scopeHint(feed.scope, district, language)} />
      </View>
      {!filters.category && feed.scope !== 'india' ? <Briefing stories={stories} onOpen={openStory} /> : null}
      {dirty ? (
        <View style={styles.activeFilters}>
          {filters.category ? <Chip small active label={CATEGORY_LIST.find((x) => x.id === filters.category)?.[language] ?? ''} onPress={() => setFilters({ category: null })} icon="close" /> : null}
          {filters.lang !== 'all' ? <Chip small active label={filters.lang === 'kn' ? 'ಕನ್ನಡ' : 'English'} onPress={() => setFilters({ lang: 'all' })} icon="close" /> : null}
          {filters.sources.length ? <Chip small active label={`${t('sourcesLbl')} · ${filters.sources.length}`} onPress={() => setFilters({ sources: [] })} icon="close" /> : null}
          <Chip small label={t('reset')} onPress={resetFilters} />
        </View>
      ) : null}
      {feed.scope === 'district' && stories.length > 0 && stories.length < 5 ? (
        <View style={[styles.hint, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Ionicons name="information-circle-outline" size={18} color={c.textMuted} />
          <Text style={{ color: c.textMuted, flex: 1, fontSize: 13 }}>{t('fewStories', { n: stories.length, place })}</Text>
          <Chip small label={t('widenNearby')} onPress={() => setScope('nearby')} />
        </View>
      ) : null}
    </View>
  ), [dirty, stories, openStory, rings, c, feed.scope, setScope, district, language, filters, setFilters, resetFilters, t, place]);

  const empty = useMemo(() => {
    if (feed.status === 'loading') return <View><SkeletonCard /><SkeletonCard /></View>;
    if (feed.status === 'error') {
      return <EmptyState icon="cloud-offline-outline" title={t('errorTitle')} hint={t('errorHint')} action={<PrimaryButton label={t('retry')} icon="refresh" onPress={feed.refresh} />} />;
    }
    return (
      <EmptyState icon="newspaper-outline" title={t('noStories')} hint={t('noStoriesHint')} action={
        <>
          {feed.scope === 'district' ? <PrimaryButton label={t('widenNearby')} onPress={() => setScope('nearby')} /> : null}
          {feed.scope === 'nearby' ? <PrimaryButton label={t('widenState')} onPress={() => setScope('state')} /> : null}
          {dirty ? <PrimaryButton label={t('reset')} tone="neutral" onPress={resetFilters} /> : null}
        </>
      } />
    );
  }, [feed.status, feed.scope, dirty, t]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Column>
        <NewPill count={feed.pendingCount} onPress={showPending} top={52} />
        <FlatList
          ref={listRef}
          data={stories}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          refreshControl={<RefreshControl refreshing={feed.refreshing && feed.status !== 'loading'} onRefresh={feed.refresh} tintColor={c.brand} colors={[c.brand, c.accent]} progressBackgroundColor={c.surface} />}
          onEndReached={feed.hasMore ? feed.loadMore : undefined}
          onEndReachedThreshold={0.6}
          initialNumToRender={5}
          maxToRenderPerBatch={6}
          updateCellsBatchingPeriod={25}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={stories.length > 0 && !feed.hasMore ? (
            <Text style={{ color: c.textFaint, textAlign: 'center', paddingVertical: space.xl, fontSize: 13, fontWeight: '600' }}>{t('caughtUp')}</Text>
          ) : undefined}
        />
      </Column>

      <FilterSheet visible={filterOpen} onClose={() => setFilterOpen(false)} stories={feed.stories} resultCount={stories.length} />
      <DistrictSheet visible={districtOpen} onClose={() => setDistrictOpen(false)} selected={district} onSelect={(id) => update({ district: id, scope: 'district' })} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tabsWrap: { borderBottomWidth: 1 },
  activeFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: space.lg, paddingVertical: space.sm },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: space.lg, marginVertical: space.sm, padding: 12, borderRadius: radius.md, borderWidth: 1, flexWrap: 'wrap' },
});
