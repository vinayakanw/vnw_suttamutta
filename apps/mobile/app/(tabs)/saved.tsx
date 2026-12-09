import React, { useCallback } from 'react';
import { FlatList, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Story } from '../../src/types';
import { useLibrary } from '../../src/state/library';
import { useT, useTheme } from '../../src/state/settings';
import { rememberStory } from '../../src/lib/storyCache';
import { StoryCard } from '../../src/components/StoryCard';
import { Column } from '../../src/components/Column';
import { EmptyState, ScreenTitle } from '../../src/components/ui';
import { space } from '../../src/theme/tokens';

export default function SavedScreen() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const { saved } = useLibrary();
  const openStory = useCallback((s: Story) => { rememberStory(s); router.push({ pathname: '/story/[id]', params: { id: s.id } }); }, [router]);
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Column>
        <ScreenTitle>{t('tabSaved')}</ScreenTitle>
        <FlatList
          data={saved}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <StoryCard story={item} onOpen={openStory} />}
          ListEmptyComponent={<EmptyState icon="bookmark-outline" title={t('savedEmptyTitle')} hint={t('savedEmptyHint')} />}
          contentContainerStyle={{ paddingBottom: space.xxl }}
          removeClippedSubviews={Platform.OS === 'android'}
          showsVerticalScrollIndicator={false}
        />
      </Column>
    </SafeAreaView>
  );
}
