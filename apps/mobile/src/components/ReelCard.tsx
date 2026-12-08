import React, { memo, useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Story } from '../types';
import { useLibrary } from '../state/library';
import { useFs, useSettings, useT } from '../state/settings';
import { font, radius } from '../theme/tokens';
import { timeAgo } from '../lib/time';
import { isPlayable } from '../lib/video';
import { haptic, openOriginal, shareStory } from '../lib/native';
import { getDistrict } from '../data/regions';
import { categoryLabel } from '../lib/categories';
import type { IconName } from './ui';
import { StoryCover } from './StoryCover';
import { ReelVideo } from './ReelVideo';
import { Scrim } from './Gradient';
import { HeartBurst, type HeartBurstHandle } from './HeartBurst';
import { useDoubleTap } from './useDoubleTap';

function Rail({ icon, label: text, onPress, active, tint }: { icon: IconName; label: string; onPress: () => void; active?: boolean; tint?: string }) {
  return (
    <Pressable onPress={() => { haptic(); onPress(); }} accessibilityRole="button" accessibilityLabel={text} style={styles.rail} hitSlop={6}>
      <View style={styles.railIcon}><Ionicons name={icon} size={23} color={active && tint ? tint : '#fff'} /></View>
      <Text style={styles.railLabel} numberOfLines={1}>{text}</Text>
    </Pressable>
  );
}

interface Props { story: Story; height: number; active: boolean; onOpen: (s: Story) => void; onSources: (s: Story) => void }

/** One full-screen reel. Compact type so the story stays visible; plays the publisher's video when there is one and the reel is on screen. */
export const ReelCard = memo(function ReelCard({ story, height, active, onOpen, onSources }: Props) {
  const t = useT();
  const fs = useFs();
  const { language, dataSaver } = useSettings();
  const lib = useLibrary();
  const heart = useRef<HeartBurstHandle>(null);
  const [muted, setMuted] = useState(true);
  const liked = lib.isLiked(story.id);
  const saved = lib.isSaved(story.id);
  const district = getDistrict(story.geo.districtIds[0]);
  const multi = story.coverage.count > 1;
  const serif = story.language === 'kn' ? undefined : font.serif;
  const video = isPlayable(story.video) ? story.video : null;
  const playing = !!video && active && !dataSaver; // only the visible reel plays; data saver never auto-plays

  const like = useCallback(() => { if (!lib.isLiked(story.id)) { haptic('success'); lib.toggleLike(story.id); } heart.current?.play(); }, [lib, story.id]);
  const tap = useDoubleTap(() => onOpen(story), like);

  return (
    <View style={{ height, backgroundColor: '#000' }}>
      <StoryCover story={story} big style={StyleSheet.absoluteFill as any} />
      {playing && video ? <ReelVideo video={video} muted={muted} /> : null}
      <Scrim position="bottom" height={0.62} max={0.9} />
      <Scrim position="top" height={0.2} max={0.5} />
      <Pressable style={StyleSheet.absoluteFill} onPress={tap} accessibilityLabel={story.title} accessibilityRole="button" />
      <HeartBurst ref={heart} size={110} />

      <View style={styles.rails} pointerEvents="box-none">
        <Rail icon={liked ? 'heart' : 'heart-outline'} label={t('like')} onPress={like} active={liked} tint="#FF4D5E" />
        <Rail icon={saved ? 'bookmark' : 'bookmark-outline'} label={saved ? t('saved') : t('save')} onPress={() => lib.toggleSave(story)} active={saved} tint="#FFFFFF" />
        <Rail icon="share-outline" label={t('share')} onPress={() => shareStory(story)} />
        <Rail icon="layers-outline" label={language === 'kn' ? `${story.coverage.count} ಮೂಲ` : story.coverage.count > 1 ? `${story.coverage.count} sources` : '1 source'} onPress={() => onSources(story)} active={multi} tint="#FFFFFF" />
        {video ? <Rail icon={muted ? 'volume-mute-outline' : 'volume-high-outline'} label={muted ? t('soundOff') : t('soundOn')} onPress={() => setMuted((m) => !m)} /> : null}
      </View>

      <View style={styles.bottom} pointerEvents="box-none">
        <View style={styles.kickerRow}>
          {video ? <View style={[styles.pill, { backgroundColor: '#fff' }]}><Ionicons name="play" size={9} color="#111" /><Text style={[styles.pillText, { color: '#111' }]}>{t('videoBadge')}</Text></View> : null}
          <View style={styles.pill}><Text style={styles.pillText}>{categoryLabel(story.category, language)}</Text></View>
          {district ? <View style={[styles.pill, { backgroundColor: 'rgba(214,40,57,0.9)' }]}><Text style={styles.pillText}>{language === 'kn' ? district.nameKn : district.name}</Text></View> : null}
        </View>
        <Text style={[styles.headline, { fontFamily: serif, fontSize: fs(20), lineHeight: fs(26) }]} numberOfLines={4}>{story.title}</Text>
        {story.summary ? <Text style={[styles.summary, { fontFamily: serif, fontSize: fs(13.5), lineHeight: fs(19) }]} numberOfLines={2}>{story.summary}</Text> : null}
        <Text style={styles.byline} numberOfLines={1}>
          <Text style={{ fontWeight: '800', color: '#fff' }}>{story.source.name}</Text>{'  ·  '}{timeAgo(story.publishedAt, language)}{multi ? `  ·  ${t('sourcesN', { n: story.coverage.count })}` : ''}
        </Text>
        <Pressable onPress={() => openOriginal(story.url)} accessibilityRole="link" style={styles.cta}>
          <Text style={{ color: '#111', fontSize: 12.5, fontWeight: '800' }}>{t('openAt', { source: story.source.name })}</Text>
          <Ionicons name="arrow-forward" size={13} color="#111" />
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  rails: { position: 'absolute', right: 6, bottom: 34, alignItems: 'center', gap: 12 },
  rail: { alignItems: 'center', width: 60, gap: 2 },
  railIcon: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.38)', alignItems: 'center', justifyContent: 'center' },
  railLabel: { color: '#fff', fontSize: 10.5, fontWeight: '700' },
  bottom: { position: 'absolute', left: 14, right: 70, bottom: 26 },
  kickerRow: { flexDirection: 'row', gap: 6, marginBottom: 8, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm },
  pillText: { color: '#fff', fontSize: 10.5, fontWeight: '800' },
  headline: { color: '#fff', fontWeight: '800', letterSpacing: -0.2 },
  summary: { color: 'rgba(255,255,255,0.85)', marginTop: 6 },
  byline: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 10 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#fff', borderRadius: radius.md },
});
