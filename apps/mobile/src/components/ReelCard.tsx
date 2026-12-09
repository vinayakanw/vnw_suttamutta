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
    <Pressable onPress={() => { haptic(); onPress(); }} accessibilityRole="button" accessibilityLabel={text} style={({ pressed }) => [styles.rail, pressed && { opacity: 0.68, transform: [{ scale: 0.94 }] }]} hitSlop={6}>
      <View style={styles.railIcon}><Ionicons name={icon} size={23} color={active && tint ? tint : '#fff'} /></View>
      <Text style={styles.railLabel} numberOfLines={1}>{text}</Text>
    </Pressable>
  );
}

interface Props { story: Story; height: number; active: boolean; preload?: boolean; topInset?: number; onOpen: (s: Story) => void }

/** One full-screen reel. Compact type so the story stays visible; plays the publisher's video when there is one and the reel is on screen. */
export const ReelCard = memo(function ReelCard({ story, height, active, preload = false, topInset = 0, onOpen }: Props) {
  const t = useT();
  const fs = useFs();
  const { language, dataSaver } = useSettings();
  const lib = useLibrary();
  const heart = useRef<HeartBurstHandle>(null);
  const [muted, setMuted] = useState(false);
  const liked = lib.isLiked(story.id);
  const saved = lib.isSaved(story.id);
  const district = getDistrict(story.geo.districtIds[0]);
  const serif = story.language === 'kn' ? undefined : font.serif;
  const video = isPlayable(story.video) ? story.video : null;
  const mountVideo = !!video && (active || preload) && !dataSaver; // preload next reel while keeping data saver off

  const like = useCallback(() => { if (!lib.isLiked(story.id)) { haptic('success'); lib.toggleLike(story.id); } heart.current?.play(); }, [lib, story.id]);
  const toggleLikeBtn = useCallback(() => { if (!lib.isLiked(story.id)) { haptic('success'); heart.current?.play(); } else haptic(); lib.toggleLike(story.id); }, [lib, story.id]);
  const tap = useDoubleTap(() => onOpen(story), like);

  return (
    <View style={{ height, backgroundColor: '#000' }}>
      <StoryCover story={story} big style={StyleSheet.absoluteFill as any} />
      {mountVideo && video ? <ReelVideo video={video} muted={muted} active={active} topInset={topInset} bottomInset={video ? 142 : 0} /> : null}
      <Scrim position="bottom" height={video ? 0.42 : 0.56} max={0.88} />
      <Scrim position="top" height={0.2} max={0.55} />
      <Pressable style={StyleSheet.absoluteFill} onPress={tap} accessibilityLabel={story.title} accessibilityRole="button" />
      <HeartBurst ref={heart} size={110} />

      <View style={styles.rails} pointerEvents="box-none">
        <Rail icon={liked ? 'heart' : 'heart-outline'} label={t('like')} onPress={toggleLikeBtn} active={liked} tint="#FF4D5E" />
        <Rail icon={saved ? 'bookmark' : 'bookmark-outline'} label={saved ? t('saved') : t('save')} onPress={() => lib.toggleSave(story)} active={saved} tint="#FFFFFF" />
        <Rail icon="share-outline" label={t('share')} onPress={() => shareStory(story)} />
        {video ? <Rail icon={muted ? 'volume-mute-outline' : 'volume-high-outline'} label={muted ? t('soundOff') : t('soundOn')} onPress={() => setMuted((m) => !m)} /> : null}
      </View>

      <View style={styles.bottom} pointerEvents="box-none">
        <View style={styles.kickerRow}>
          {video ? <View style={[styles.pill, { backgroundColor: '#fff' }]}><Ionicons name="play" size={9} color="#111" /><Text style={[styles.pillText, { color: '#111' }]}>{t('videoBadge')}</Text></View> : null}
          <View style={styles.pill}><Text style={styles.pillText}>{categoryLabel(story.category, language)}</Text></View>
          {district ? <View style={[styles.pill, { backgroundColor: 'rgba(214,40,57,0.9)' }]}><Text style={styles.pillText}>{language === 'kn' ? district.nameKn : district.name}</Text></View> : null}
        </View>
        <Text style={[styles.headline, { fontFamily: serif, fontSize: fs(15.5), lineHeight: fs(21) }]} numberOfLines={2}>{story.title}</Text>
        {!video && story.summary ? <Text style={[styles.summary, { fontFamily: serif, fontSize: fs(12.5), lineHeight: fs(17) }]} numberOfLines={2}>{story.summary}</Text> : null}
        <View style={styles.metaRow}>
          <Text style={styles.byline} numberOfLines={1}>
            <Text style={{ fontWeight: '800', color: '#fff' }}>{story.source.name}</Text>{' · '}{timeAgo(story.publishedAt, language)}
          </Text>
          <Pressable onPress={() => openOriginal(story.url)} accessibilityRole="link" style={({ pressed }) => [styles.cta, pressed && { opacity: 0.75 }]}>
            <Text style={{ color: '#111', fontSize: 11.5, fontWeight: '800' }} numberOfLines={1}>{t('openAt', { source: story.source.name })}</Text>
            <Ionicons name="arrow-forward" size={12} color="#111" />
          </Pressable>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  rails: { position: 'absolute', right: 6, bottom: 26, alignItems: 'center', gap: 10 },
  rail: { alignItems: 'center', width: 58, gap: 2 },
  railIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.42)', alignItems: 'center', justifyContent: 'center' },
  railLabel: { color: '#fff', fontSize: 10, fontWeight: '700' },
  bottom: { position: 'absolute', left: 14, right: 70, bottom: 18 },
  kickerRow: { flexDirection: 'row', gap: 5, marginBottom: 6, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: radius.sm },
  pillText: { color: '#fff', fontSize: 9.5, fontWeight: '800' },
  headline: { color: '#fff', fontWeight: '800', letterSpacing: -0.2 },
  summary: { color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  metaRow: { marginTop: 6, gap: 6 },
  byline: { color: 'rgba(255,255,255,0.8)', fontSize: 11 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#fff', borderRadius: radius.md },
});
