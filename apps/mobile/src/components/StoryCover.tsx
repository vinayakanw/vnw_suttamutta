import React, { memo, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Story } from '../types';
import { label, radius, sourceColor } from '../theme/tokens';
import { getDistrict } from '../data/regions';
import { categoryLabel } from '../lib/categories';
import { initials } from '../lib/text';
import { useSettings, useTheme } from '../state/settings';
import { Gradient } from './Gradient';

const ratioCache = new Map<string, number>();
function rememberRatio(uri: string, r: number) {
  if (ratioCache.size >= 300) ratioCache.delete(ratioCache.keys().next().value!);
  ratioCache.set(uri, r);
}

/**
 * A story's visual. The publisher's own photo when we have one; otherwise a clean typographic/gradient panel.
 * We deliberately never attach stock/unrelated photos: a wrong picture on a news story is misinformation.
 */
export const StoryCover = memo(function StoryCover({ story, style, big = false }: { story: Story; style?: StyleProp<ViewStyle>; big?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [ratio, setRatio] = useState<number | null>(() => (story.image ? ratioCache.get(story.image) ?? null : null));
  const { language, dataSaver } = useSettings();
  const c = useTheme();
  const district = getDistrict(story.geo.districtIds[0]);
  const place = district ? (language === 'kn' ? district.nameKn : district.name) : null;
  const bg = big ? '#141414' : c.surfaceAlt;

  useEffect(() => {
    setFailed(false);
    setRatio(story.image ? ratioCache.get(story.image) ?? null : null);
  }, [story.image]);

  if (story.image && !failed && !dataSaver) {
    return (
      <View style={[styles.fill, { backgroundColor: bg }, style, !big && ratio != null && { aspectRatio: ratio }]}>
        {big ? <Gradient from={sourceColor(story.source.name)} to="#111111" /> : null}
        <Image
          source={{ uri: story.image }}
          style={big ? styles.bigImg : styles.img}
          resizeMode="contain"
          fadeDuration={120}
          onLoad={(e) => {
            if (big || !story.image) return;
            const src = e.nativeEvent?.source;
            if (src?.width > 0 && src?.height > 0) {
              const r = Math.min(2.2, Math.max(0.75, src.width / src.height));
              rememberRatio(story.image, r);
              setRatio((prev) => (prev === r ? prev : r));
            }
          }}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  }
  if (big) {
    return (
      <View style={[styles.fill, { backgroundColor: bg }, style]}>
        <Gradient from={sourceColor(story.source.name)} to="#111111" />
        <View style={styles.watermarkWrap} pointerEvents="none">
          <View style={styles.watermarkBadge}>
            <Text style={styles.watermarkText}>{initials(story.source.name)}</Text>
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.fill, { backgroundColor: bg }, style]}>
      <View style={[styles.tag, { borderColor: c.rule }]}>
        <Text style={[label, { color: c.text, fontSize: 10.5 }]} numberOfLines={1}>{categoryLabel(story.category, language)}{place ? `  ·  ${place}` : ''}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { overflow: 'hidden', width: '100%' },
  img: { width: '100%', height: '100%' },
  bigImg: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  tag: { position: 'absolute', top: 12, left: 12, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 9, paddingVertical: 5, maxWidth: '80%' },
  watermarkWrap: { position: 'absolute', left: 0, right: 0, top: '24%', alignItems: 'center' },
  watermarkBadge: { width: 84, height: 84, borderRadius: 22, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  watermarkText: { color: 'rgba(255,255,255,0.5)', fontSize: 28, fontWeight: '900', letterSpacing: 1 },
});
