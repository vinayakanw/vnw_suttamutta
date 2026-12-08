import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAlerts } from '../state/alerts';
import { useSettings, useT, useTheme } from '../state/settings';
import { districtName, getDistrict } from '../data/regions';
import { font, label, radius } from '../theme/tokens';
import { timeAgo } from '../lib/time';
import { rememberStory } from '../lib/storyCache';
import { storyRoute } from '../lib/routing';

/** Slide-down banner announcing a new story. Tap to read; auto-hides; fully controlled by the reader's notification settings. */
export function NotificationBanner() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, district } = useSettings();
  const { banner, dismiss } = useAlerts();
  const y = useRef(new Animated.Value(-160)).current;

  useEffect(() => { Animated.spring(y, { toValue: banner ? 0 : -160, friction: 9, tension: 70, useNativeDriver: true }).start(); }, [banner, y]);
  if (!banner) return null;

  const { story, extra } = banner;
  const place = districtName(getDistrict(story.geo.districtIds[0] ?? district), language);
  return (
    <Animated.View style={[styles.wrap, { top: insets.top + 6, transform: [{ translateY: y }] }]} pointerEvents="box-none">
      <Pressable
        onPress={() => { rememberStory(story); dismiss(); router.push(storyRoute(story.id)); }}
        accessibilityRole="alert" accessibilityLabel={story.title}
        style={[styles.card, { backgroundColor: c.text, borderColor: c.text }]}
      >
        <View style={{ flex: 1 }}>
          <View style={styles.kRow}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.brand }} />
            <Text style={[label, { color: c.bg, fontSize: 10.5 }]}>{t('notifNewIn', { place })}{extra > 0 ? `   ${t('notifMore', { n: extra })}` : ''}</Text>
          </View>
          <Text style={{ color: c.bg, fontSize: 16.5, lineHeight: 22, fontWeight: '800', marginTop: 5, fontFamily: story.language === 'kn' ? undefined : font.serif }} numberOfLines={2}>{story.title}</Text>
          <Text style={{ color: c.bg, opacity: 0.7, fontSize: 12, marginTop: 4 }}>{story.source.name} · {timeAgo(story.publishedAt, language)}</Text>
        </View>
        <Pressable onPress={dismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('close')} style={{ padding: 4 }}>
          <Ionicons name="close" size={20} color={c.bg} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 100, alignItems: 'center' },
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderWidth: 1, borderRadius: radius.md, width: '100%', maxWidth: 560, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  kRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
