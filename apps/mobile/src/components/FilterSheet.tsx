import React from 'react';
import { ScrollView, View } from 'react-native';
import type { Story } from '../types';
import { DEFAULT_FILTERS, useSettings, useT } from '../state/settings';
import { CATEGORY_LIST } from '../lib/categories';
import { Chip, PrimaryButton, Section, Sheet } from './ui';
import { space } from '../theme/tokens';

const WINDOWS = [{ h: 1, k: 'last1h' }, { h: 6, k: 'last6h' }, { h: 24, k: 'last24h' }, { h: 72, k: 'last3d' }, { h: 168, k: 'last7d' }] as const;

/** Filters apply live as you tap; the button shows how many stories match right now. */
export function FilterSheet({ visible, onClose, resultCount }: { visible: boolean; onClose: () => void; stories?: Story[]; resultCount: number }) {
  const t = useT();
  const { language, filters, setFilters, resetFilters } = useSettings();
  const dirty = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <Sheet visible={visible} onClose={onClose} title={t('filters')} tall>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.lg }}>
        <Section title={t('time')}>
          {WINDOWS.map((w) => <Chip key={w.h} label={t(w.k)} active={filters.windowHours === w.h} onPress={() => setFilters({ windowHours: w.h })} />)}
        </Section>
        <Section title={t('category')}>
          <Chip label={t('all')} active={!filters.category} onPress={() => setFilters({ category: null })} />
          {CATEGORY_LIST.map((c) => <Chip key={c.id} label={c[language]} active={filters.category === c.id} onPress={() => setFilters({ category: c.id })} />)}
        </Section>
        <Section title={t('language')}>
          <Chip label={t('langAll')} active={filters.lang === 'all'} onPress={() => setFilters({ lang: 'all' })} />
          <Chip label={t('langEn')} active={filters.lang === 'en'} onPress={() => setFilters({ lang: 'en' })} />
          <Chip label={t('langKn')} active={filters.lang === 'kn'} onPress={() => setFilters({ lang: 'kn' })} />
        </Section>
        <Section title={t('sortBy')}>
          <Chip label={t('sortLatest')} active={filters.sort === 'latest'} onPress={() => setFilters({ sort: 'latest' })} />
          <Chip label={t('sortTop')} active={filters.sort === 'top'} onPress={() => setFilters({ sort: 'top' })} />
        </Section>
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: space.sm, paddingTop: space.sm }}>
        {dirty ? <PrimaryButton label={t('reset')} tone="neutral" onPress={resetFilters} style={{ flex: 1 }} /> : null}
        <PrimaryButton label={`${t('apply')} · ${resultCount}`} onPress={onClose} style={{ flex: 2 }} />
      </View>
    </Sheet>
  );
}
