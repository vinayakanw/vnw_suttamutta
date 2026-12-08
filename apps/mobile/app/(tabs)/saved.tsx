import React, { useState } from 'react';
import { FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Story } from '../../src/types';
import { useLibrary } from '../../src/state/library';
import { useT, useTheme } from '../../src/state/settings';
import { StoryCard } from '../../src/components/StoryCard';
import { SourcesSheet } from '../../src/components/SourcesSheet';
import { Column } from '../../src/components/Column';
import { EmptyState, ScreenTitle } from '../../src/components/ui';

export default function SavedScreen() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const { saved } = useLibrary();
  const [sourcesFor, setSourcesFor] = useState<Story | null>(null);
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Column>
        <ScreenTitle>{t('tabSaved')}</ScreenTitle>
        <FlatList
          data={saved}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <StoryCard story={item} onOpen={(s) => router.push({ pathname: '/story/[id]', params: { id: s.id } })} onSources={setSourcesFor} />}
          ListEmptyComponent={<EmptyState icon="bookmark-outline" title={t('savedEmptyTitle')} hint={t('savedEmptyHint')} />}
          showsVerticalScrollIndicator={false}
        />
      </Column>
      <SourcesSheet story={sourcesFor} onClose={() => setSourcesFor(null)} />
    </SafeAreaView>
  );
}
