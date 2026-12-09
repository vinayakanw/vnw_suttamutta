import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStory } from '../../src/hooks/useStory';
import { useConnectivity } from '../../src/state/connectivity';
import { useLibrary } from '../../src/state/library';
import { useFs, useSettings, useT, useTheme } from '../../src/state/settings';
import { StoryCover } from '../../src/components/StoryCover';
import { Chip, EmptyState, IconButton, Kicker, PrimaryButton, Rule } from '../../src/components/ui';
import { Column } from '../../src/components/Column';
import { api } from '../../src/lib/api';
import { openOriginal, shareStory } from '../../src/lib/native';
import { timeAgo } from '../../src/lib/time';
import { categoryLabel } from '../../src/lib/categories';
import { districtName, getDistrict } from '../../src/data/regions';
import { font, space, radius } from '../../src/theme/tokens';
import { REPO_URL as REPO } from '../../src/lib/config';



export default function StoryScreen() {
  const c = useTheme();
  const t = useT();
  const fs = useFs();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { story, loading } = useStory(id);
  const { online } = useConnectivity();
  const lib = useLibrary();
  const { language, mutedSources, update } = useSettings();
  const [sum, setSum] = useState<{ summary: string; aiGenerated: boolean } | null>(null);
  const [sumBusy, setSumBusy] = useState(false);

  useEffect(() => { setSum(null); setSumBusy(false); }, [id]);

  const canSummarize = online && (story?.summary?.trim().length ?? 0) >= 200 && !sum;
  const runSummarize = async () => {
    if (!story?.summary || sumBusy) return;
    setSumBusy(true);
    try {
      const r = await api.summarize(story.summary);
      setSum({ summary: r.summary, aiGenerated: r.aiGenerated });
    } catch { /* silent: original summary remains visible */ }
    finally { setSumBusy(false); }
  };

  if (!story) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
        <IconButton icon="close" label={t('close')} onPress={() => router.back()} style={{ alignSelf: 'flex-end', margin: 12 }} />
        {loading ? <View style={{ padding: space.xxl, alignItems: 'center', gap: 12 }}><ActivityIndicator color={c.text} /><Text style={{ color: c.textMuted }}>{t('storyLoading')}</Text></View>
          : <EmptyState icon="newspaper-outline" title={t('storyNotFound')} hint={t('noStoriesHint')} action={<PrimaryButton label={t('close')} tone="neutral" onPress={() => router.back()} />} />}
      </View>
    );
  }
  const place = districtName(getDistrict(story.geo.districtIds[0]), language);
  const hasPlace = story.geo.districtIds.length > 0;
  const liked = lib.isLiked(story.id), saved = lib.isSaved(story.id);
  const serif = story.language === 'kn' ? undefined : font.serif;
  const report = () => Linking.openURL(`${REPO}/issues/new?template=bug_report.yml&title=${encodeURIComponent('Story problem: ' + story.title.slice(0, 60))}&body=${encodeURIComponent(`Story id: ${story.id}\nHeadline: ${story.title}\nSource: ${story.source.name}\nLink: ${story.url}\n\nWhat is wrong (district, category, or other)?`)}`);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Column max={720}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40, paddingTop: insets.top + 52 }}>
          <View style={{ paddingHorizontal: space.lg }}>
            <Kicker color={c.textMuted}>{categoryLabel(story.category, language)}{hasPlace ? `  ·  ${place}` : ''}</Kicker>
            <Text style={{ color: c.text, fontSize: fs(30), lineHeight: fs(37), fontWeight: '900', letterSpacing: -0.6, marginTop: 10, fontFamily: serif }}>{story.title}</Text>
            <Text style={{ color: c.textMuted, fontSize: 14, marginTop: 10 }}>
              <Text style={{ color: c.text, fontWeight: '800' }}>{story.source.name}</Text>{'  ·  '}{timeAgo(story.publishedAt, language)}
            </Text>
            <Rule style={{ marginTop: space.md }} />
          </View>
          {story.image ? <View style={{ paddingHorizontal: space.lg, marginTop: space.md }}><StoryCover story={story} style={{ aspectRatio: 1.5, borderRadius: radius.md }} /></View> : null}
          <View style={{ padding: space.lg, gap: 14 }}>
            <Text style={{ color: c.textMuted, fontSize: fs(17), lineHeight: fs(27), fontFamily: serif }}>{story.summary ?? t('summaryNone')}</Text>
            {sum ? (
              <View style={{ padding: space.md, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, gap: 6 }}>
                <Kicker color={sum.aiGenerated ? c.brand : c.textMuted}>{sum.aiGenerated ? t('aiSummaryBadge') : t('keyPointsBadge')}</Kicker>
                <Text style={{ color: c.text, fontSize: fs(15.5), lineHeight: fs(23), fontFamily: serif }}>{sum.summary}</Text>
              </View>
            ) : null}
            <PrimaryButton label={t('readFull')} icon="open-outline" onPress={() => openOriginal(story.url)} />
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Chip label={t('like')} icon={liked ? 'heart' : 'heart-outline'} active={liked} onPress={() => lib.toggleLike(story.id)} />
              <Chip label={saved ? t('saved') : t('save')} icon={saved ? 'bookmark' : 'bookmark-outline'} active={saved} onPress={() => lib.toggleSave(story)} />
              <Chip label={t('share')} icon="share-outline" onPress={() => shareStory(story)} />
              {canSummarize ? <Chip label={sumBusy ? t('summarizing') : t('summarizeBtn')} icon="sparkles-outline" onPress={runSummarize} /> : null}
            </View>

            <View style={{ gap: 2 }}>
              {!mutedSources.includes(story.source.id) ? (
                <Pressable onPress={() => { update({ mutedSources: [...mutedSources, story.source.id] }); router.back(); }} accessibilityRole="button" style={styles.link}>
                  <Ionicons name="eye-off-outline" size={17} color={c.textMuted} />
                  <Text style={{ color: c.textMuted, fontSize: 13.5, fontWeight: '600' }}>{language === 'kn' ? `${story.source.name} ಮರೆಮಾಡಿ` : `Hide stories from ${story.source.name}`}</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={report} accessibilityRole="link" style={styles.link}>
                <Ionicons name="flag-outline" size={17} color={c.textMuted} />
                <Text style={{ color: c.textMuted, fontSize: 13.5, fontWeight: '600' }}>{t('reportStory')}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </Column>
      <View style={[styles.top, { paddingTop: insets.top + 4, backgroundColor: c.bg, borderColor: c.border }]}>
        <IconButton icon="close" label={t('close')} onPress={() => router.back()} />
        <Text style={{ color: c.text, fontSize: 19, fontWeight: '900', letterSpacing: -0.5 }}>Suttamutta</Text>
        <IconButton icon="share-outline" label={t('share')} onPress={() => shareStory(story)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 4, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9 },
});
