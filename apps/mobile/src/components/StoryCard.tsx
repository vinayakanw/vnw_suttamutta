import React, { memo, useCallback, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Story } from '../types';
import { useLibrary } from '../state/library';
import { useFs, useSettings, useT, useTheme } from '../state/settings';
import { font, radius, space } from '../theme/tokens';
import { timeAgo } from '../lib/time';
import { isNew } from '../lib/insights';
import { openOriginal, shareStory, haptic } from '../lib/native';
import { getDistrict } from '../data/regions';
import { categoryLabel } from '../lib/categories';
import { Avatar, IconButton } from './ui';
import { StoryCover } from './StoryCover';
import { HeartBurst, type HeartBurstHandle } from './HeartBurst';
import { useDoubleTap } from './useDoubleTap';

interface Props { story: Story; onOpen: (s: Story) => void; onSources: (s: Story) => void; lead?: boolean }

/** A news post: source and place, photo (only if the publisher supplied one), actions, serif headline, summary, link to the original. */
export const StoryCard = memo(function StoryCard({ story, onOpen, onSources, lead = false }: Props) {
  const c = useTheme();
  const t = useT();
  const fs = useFs();
  const { language, dataSaver } = useSettings();
  const lib = useLibrary();
  const heart = useRef<HeartBurstHandle>(null);
  const liked = lib.isLiked(story.id);
  const saved = lib.isSaved(story.id);
  const district = getDistrict(story.geo.districtIds[0]);
  const multi = story.coverage.count > 1;
  const hasPhoto = !!story.image && !dataSaver;
  const serif = story.language === 'kn' ? undefined : font.serif;

  const like = useCallback(() => { if (!lib.isLiked(story.id)) { haptic('success'); lib.toggleLike(story.id); } heart.current?.play(); }, [lib, story.id]);
  const coverTap = useDoubleTap(() => onOpen(story), like);

  return (
    <View style={[styles.card, { borderColor: c.border }]}>
      <View style={styles.head}>
        <Avatar name={story.source.name} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>{story.source.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {isNew(story) ? <View style={[styles.newTag, { backgroundColor: c.brand }]}><Text style={styles.newText}>{language === 'kn' ? 'ಹೊಸ' : 'NEW'}</Text></View> : null}
            <Text style={{ color: c.textMuted, fontSize: 12, flexShrink: 1 }} numberOfLines={1}>{timeAgo(story.publishedAt, language)} · {categoryLabel(story.category, language)}</Text>
          </View>
        </View>
        {district ? (
          <View style={[styles.geo, { backgroundColor: c.brandSoft }]}>
            <Ionicons name="location" size={12} color={c.brand} />
            <Text style={{ color: c.brand, fontSize: 12, fontWeight: '800' }} numberOfLines={1}>{language === 'kn' ? district.nameKn : district.name}</Text>
          </View>
        ) : null}
      </View>

      {hasPhoto ? (
        <Pressable onPress={coverTap} accessibilityRole="imagebutton" accessibilityLabel={story.title} style={{ marginHorizontal: space.lg }}>
          <StoryCover story={story} style={{ aspectRatio: lead ? 1.3 : 1.6, borderRadius: radius.md }} />
          <HeartBurst ref={heart} />
        </Pressable>
      ) : null}

      <View style={styles.actions}>
        <IconButton icon={liked ? 'heart' : 'heart-outline'} color={liked ? c.brand : c.text} label={t('like')} onPress={like} size={25} />
        <IconButton icon="paper-plane-outline" label={t('share')} onPress={() => shareStory(story)} size={24} />
        <Pressable onPress={() => onSources(story)} accessibilityRole="button" accessibilityLabel={t('crossCheck')} style={[styles.xcheck, { backgroundColor: multi ? c.surface : 'transparent', borderColor: c.border }]}>
          <Ionicons name="layers-outline" size={16} color={multi ? c.brand : c.textFaint} />
          <Text style={{ color: multi ? c.text : c.textMuted, fontSize: 12.5, fontWeight: '700' }}>{multi ? t('sourcesN', { n: story.coverage.count }) : t('sources1')}</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <IconButton icon={saved ? 'bookmark' : 'bookmark-outline'} color={saved ? c.accent : c.text} label={saved ? t('saved') : t('save')} onPress={() => lib.toggleSave(story)} size={24} />
      </View>

      <Pressable onPress={() => onOpen(story)} style={styles.body} accessibilityRole="button" accessibilityLabel={story.title}>
        <Text style={[styles.headline, { color: c.text, fontFamily: serif, fontSize: fs(lead ? 27 : 21), lineHeight: fs(lead ? 34 : 27) }]}>{story.title}</Text>
        {story.summary ? <Text style={{ color: c.textMuted, fontSize: fs(15), lineHeight: fs(22), marginTop: 6, fontFamily: serif }} numberOfLines={lead ? 5 : 3}>{story.summary}</Text> : null}
        <Pressable onPress={() => openOriginal(story.url)} accessibilityRole="link" style={styles.readRow} hitSlop={8}>
          <Text style={{ color: c.brand, fontWeight: '800', fontSize: 13.5 }}>{t('openAt', { source: story.source.name })}</Text>
          <Ionicons name="arrow-forward" size={14} color={c.brand} />
        </Pressable>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { paddingBottom: space.lg, borderBottomWidth: StyleSheet.hairlineWidth * 2, marginBottom: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: space.lg, paddingVertical: space.md },
  newTag: { paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4 },
  newText: { color: '#fff', fontSize: 9.5, fontWeight: '900', letterSpacing: 0.6 },
  geo: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.md, maxWidth: 150 },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm, paddingTop: 4, gap: 2 },
  xcheck: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2, marginLeft: 6 },
  body: { paddingHorizontal: space.lg, paddingTop: 4 },
  headline: { fontWeight: '800', letterSpacing: -0.2 },
  readRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, alignSelf: 'flex-start' },
});
