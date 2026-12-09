import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRingData } from '../../src/hooks/useRings';
import { useSlideTimer } from '../../src/hooks/useSlideTimer';
import { useLibrary } from '../../src/state/library';
import { useFs, useSettings, useT } from '../../src/state/settings';
import { StoryCover } from '../../src/components/StoryCover';
import { Avatar } from '../../src/components/ui';
import { Column } from '../../src/components/Column';
import { nextPos, prevPos, nextRing, prevRing, segmentState, tapAction, viewerConfig, type Pos } from '../../src/lib/storyViewer';
import { openOriginal, shareStory, haptic } from '../../src/lib/native';
import { rememberStory } from '../../src/lib/storyCache';
import { timeAgo } from '../../src/lib/time';
import { categoryLabel } from '../../src/lib/categories';
import { getDistrict } from '../../src/data/regions';
import { font, radius } from '../../src/theme/tokens';

/** Instagram-style story viewer: clean unobstructed media stage, compact editorial text below, tap/arrows/swipe controls. */
export default function StoryViewer() {
  const t = useT();
  const fs = useFs();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ring } = useLocalSearchParams<{ ring: string }>();
  const { language } = useSettings();
  const lib = useLibrary();
  const rings = useRingData();
  const counts = useMemo(() => rings.map((r) => r.stories.length), [rings]);
  const [pos, setPos] = useState<Pos>(() => ({ ring: Math.max(0, rings.findIndex((r) => r.key === ring)), story: 0 }));
  const [paused, setPaused] = useState(false);
  const [width, setWidth] = useState(0);

  const close = useCallback(() => router.back(), [router]);
  const goNext = useCallback(() => { const n = nextPos(pos, counts); if (n) setPos(n); else close(); }, [pos, counts, close]);
  const goPrev = useCallback(() => setPos((p) => prevPos(p, counts)), [counts]);
  const goNextRing = useCallback(() => { const n = nextRing(pos, counts); if (n) setPos(n); else close(); }, [pos, counts, close]);
  const goPrevRing = useCallback(() => setPos((p) => prevRing(p, counts)), [counts]);

  const current = rings[pos.ring];
  const story = current?.stories[pos.story];
  const slideKey = `${current?.key}:${story?.id}`;
  const progress = useSlideTimer(viewerConfig.slideMs, paused || !story, slideKey, goNext);

  useEffect(() => { if (story) rememberStory(story); }, [story]);
  useEffect(() => { if (current) lib.markRingSeen(current.key); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [current?.key]);

  const swipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e: any, g: any) => Math.abs(g.dx) > 14 || g.dy > 14,
    onPanResponderRelease: (_e: any, g: any) => { handlers.current.swipe(g.dx, g.dy); },
  })).current;
  const handlers = useRef({ swipe: (_dx: number, _dy: number) => {} });
  handlers.current.swipe = (dx, dy) => { if (dy > 90) close(); else if (dx < -60) goNextRing(); else if (dx > 60) goPrevRing(); };

  if (!story || !current) {
    return <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}><Pressable onPress={close} accessibilityRole="button" accessibilityLabel={t('viewerClose')}><Text style={{ color: '#fff' }}>{t('noStories')}</Text></Pressable></View>;
  }
  const district = getDistrict(story.geo.districtIds[0]);
  const liked = lib.isLiked(story.id), saved = lib.isSaved(story.id);
  const serif = story.language === 'kn' ? undefined : font.serif;
  const segs = current.stories.length;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }} {...swipe.panHandlers}>
      <StatusBar style="light" />
      <Column max={520} style={{ backgroundColor: '#000' }}>
        <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {/* tap zones across the full screen: left third = previous, rest = next; hold to pause */}
          <Pressable style={StyleSheet.absoluteFill} accessibilityLabel={story.title}
            onPress={(e: any) => { const x = e?.nativeEvent?.locationX ?? width; (tapAction(x, width) === 'prev' ? goPrev : goNext)(); }}
            onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} delayLongPress={250} />

          {/* header: segmented progress + who/where + close */}
          <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
            <View style={styles.segments} pointerEvents="none">
              {Array.from({ length: segs }, (_, i) => {
                const st = segmentState(i, pos.story);
                return <View key={i} style={styles.segTrack}><View style={[styles.segFill, { width: `${(st === 1 ? 1 : st === 'active' ? progress : 0) * 100}%` as any }]} /></View>;
              })}
            </View>
            <View style={styles.headRow} pointerEvents="box-none">
              <Avatar name={story.source.name} size={32} />
              <View style={{ flex: 1 }} pointerEvents="none">
                <Text style={styles.headTitle} numberOfLines={1}>{current.label}</Text>
                <Text style={styles.headSub} numberOfLines={1}>{story.source.name} · {timeAgo(story.publishedAt, language)} · {t('viewerOf', { i: pos.story + 1, n: segs })}</Text>
              </View>
              <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('viewerClose')} style={styles.iconBtn}><Ionicons name="close" size={22} color="#fff" /></Pressable>
            </View>
          </View>

          {/* dedicated media stage so headlines and summary never cover the photo */}
          <View style={styles.stage} pointerEvents="box-none">
            <View style={styles.stageInner} pointerEvents="none">
              <StoryCover story={story} big style={StyleSheet.absoluteFill as any} />
            </View>
            <Pressable onPress={goPrev} accessibilityRole="button" accessibilityLabel={t('viewerPrev')} style={[styles.arrow, { left: 8 }]}><Ionicons name="chevron-back" size={22} color="#fff" /></Pressable>
            <Pressable onPress={goNext} accessibilityRole="button" accessibilityLabel={t('viewerNext')} style={[styles.arrow, { right: 8 }]}><Ionicons name="chevron-forward" size={22} color="#fff" /></Pressable>
            {paused ? (
              <View style={styles.pausedBadge} pointerEvents="none">
                <Ionicons name="pause" size={12} color="#fff" />
                <Text style={styles.pausedText}>{t('viewerHold')}</Text>
              </View>
            ) : null}
          </View>

          {/* compact editorial text & actions docked cleanly below the photo */}
          <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]} pointerEvents="box-none">
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8, flexWrap: 'wrap' }} pointerEvents="none">
              <View style={styles.pill}><Text style={styles.pillText}>{categoryLabel(story.category, language)}</Text></View>
              {district ? <View style={[styles.pill, { backgroundColor: 'rgba(214,40,57,0.92)' }]}><Text style={styles.pillText}>{language === 'kn' ? district.nameKn : district.name}</Text></View> : null}
            </View>
            <View pointerEvents="none">
              <Text style={[styles.headline, { fontFamily: serif, fontSize: fs(16.5), lineHeight: fs(22.5) }]} numberOfLines={3}>{story.title}</Text>
              {story.summary ? <Text style={[styles.summary, { fontFamily: serif, fontSize: fs(13), lineHeight: fs(18.5) }]} numberOfLines={3}>{story.summary}</Text> : null}
            </View>
            <View style={styles.actions} pointerEvents="box-none">
              <Pressable onPress={() => { setPaused(true); openOriginal(story.url).finally(() => setPaused(false)); }} accessibilityRole="link" style={styles.cta}>
                <Text style={{ color: '#111', fontWeight: '800', fontSize: 13, flexShrink: 1 }} numberOfLines={1}>{t('openAt', { source: story.source.name })}</Text>
                <Ionicons name="arrow-forward" size={14} color="#111" />
              </Pressable>
              <Pressable onPress={() => { haptic(); lib.toggleLike(story.id); }} accessibilityRole="button" accessibilityLabel={t('like')} style={styles.iconBtn}><Ionicons name={liked ? 'heart' : 'heart-outline'} size={22} color={liked ? '#FF4D5E' : '#fff'} /></Pressable>
              <Pressable onPress={() => { haptic(); lib.toggleSave(story); }} accessibilityRole="button" accessibilityLabel={saved ? t('saved') : t('save')} style={styles.iconBtn}><Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={21} color="#fff" /></Pressable>
              <Pressable onPress={() => shareStory(story)} accessibilityRole="button" accessibilityLabel={t('share')} style={styles.iconBtn}><Ionicons name="share-outline" size={21} color="#fff" /></Pressable>
            </View>
          </View>
        </View>
      </Column>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 12, paddingBottom: 10 },
  segments: { flexDirection: 'row', gap: 4 },
  segTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  segFill: { height: 3, backgroundColor: '#fff' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  headTitle: { color: '#fff', fontWeight: '800', fontSize: 15 },
  headSub: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  stage: { flex: 1, minHeight: 200, marginHorizontal: 10, justifyContent: 'center' },
  stageInner: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#111' },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  arrow: { position: 'absolute', width: 34, height: 42, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  pausedBadge: { position: 'absolute', top: 10, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.65)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  pausedText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  bottom: { paddingHorizontal: 16, paddingTop: 12 },
  pill: { backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm },
  pillText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  headline: { color: '#fff', fontWeight: '800', letterSpacing: -0.2 },
  summary: { color: 'rgba(255,255,255,0.82)', marginTop: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, marginRight: 'auto', flexShrink: 1 },
});
