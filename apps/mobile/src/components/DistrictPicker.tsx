import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { districtsByDivision } from '../data/regions';
import { useSettings, useT, useTheme } from '../state/settings';
import { radius, space } from '../theme/tokens';
import { haptic } from '../lib/native';
import { Sheet } from './ui';

type Row = { type: 'head'; id: string; label: string } | { type: 'district'; id: string; label: string; sub: string };

/** Searchable list of all 31 districts, grouped by revenue division. Matches English, Kannada and former names. */
export function DistrictList({ selected, onSelect }: { selected: string | null; onSelect: (id: string) => void }) {
  const c = useTheme();
  const t = useT();
  const { language } = useSettings();
  const [q, setQ] = useState('');

  const rows = useMemo<Row[]>(() => {
    const needle = q.trim().toLowerCase();
    const out: Row[] = [];
    for (const g of districtsByDivision()) {
      const list = g.districts.filter((d) =>
        !needle ||
        [d.name, d.nameKn, d.headquarters.name, d.headquarters.nameKn, d.id.replace(/-/g, ' ')].some((x) => x.toLowerCase().includes(needle)) ||
        (('ramanagara'.includes(needle) || 'ರಾಮನಗರ'.includes(needle)) && d.id === 'bengaluru-south'),
      );
      if (!list.length) continue;
      out.push({ type: 'head', id: g.division.id, label: language === 'kn' ? g.division.nameKn : g.division.name });
      for (const d of list) out.push({ type: 'district', id: d.id, label: language === 'kn' ? d.nameKn : d.name, sub: language === 'kn' ? d.name : d.nameKn });
    }
    return out;
  }, [q, language]);

  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Ionicons name="search" size={18} color={c.textMuted} />
        <TextInput value={q} onChangeText={setQ} placeholder={t('searchDistrict')} placeholderTextColor={c.textFaint} style={{ flex: 1, color: c.text, fontSize: 15, paddingVertical: 10 }} autoCorrect={false} accessibilityLabel={t('searchDistrict')} />
        {q ? <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel={t('close')}><Ionicons name="close" size={18} color={c.textMuted} /></Pressable> : null}
      </View>
      <FlatList
        data={rows} keyExtractor={(r) => r.type + r.id} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        renderItem={({ item }) => item.type === 'head' ? (
          <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', paddingTop: space.lg, paddingBottom: space.xs }}>{item.label}</Text>
        ) : (
          <Pressable onPress={() => { haptic(); onSelect(item.id); }} accessibilityRole="button" accessibilityState={{ selected: selected === item.id }}
            style={[styles.row, { borderColor: c.border, backgroundColor: selected === item.id ? c.surface : 'transparent', borderLeftWidth: 3, borderLeftColor: selected === item.id ? c.rule : 'transparent' }]}>
            <Ionicons name={selected === item.id ? 'location' : 'location-outline'} size={18} color={selected === item.id ? c.text : c.textMuted} />
            <Text style={{ color: c.text, fontSize: 16, fontWeight: selected === item.id ? '800' : '500', flex: 1 }}>{item.label}</Text>
            <Text style={{ color: c.textFaint, fontSize: 13 }}>{item.sub}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

export function DistrictSheet({ visible, onClose, selected, onSelect }: { visible: boolean; onClose: () => void; selected: string | null; onSelect: (id: string) => void }) {
  const t = useT();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('chooseDistrict')} tall>
      <View style={{ height: 480, flexShrink: 1 }}><DistrictList selected={selected} onSelect={(id) => { onSelect(id); onClose(); }} /></View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: radius.sm, paddingHorizontal: 12, marginBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
