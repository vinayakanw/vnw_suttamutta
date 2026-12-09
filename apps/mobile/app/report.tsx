import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { api, ApiError, NetworkError } from '../src/lib/api';
import { REPO_URL as REPO } from '../src/lib/config';
import { districtName, getDistrict } from '../src/data/regions';
import { useAuth } from '../src/state/auth';
import { useSettings, useT, useTheme } from '../src/state/settings';
import { Column } from '../src/components/Column';
import { Chip, IconButton, Kicker, PrimaryButton } from '../src/components/ui';
import { radius, space } from '../src/theme/tokens';

type ReportType = 'bug' | 'story' | 'source' | 'feedback';

export default function ReportScreen() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const auth = useAuth();
  const { district, language } = useSettings();
  const params = useLocalSearchParams<{ type?: string; storyId?: string; storyTitle?: string; storySource?: string }>();

  const initialType: ReportType = params.type === 'story' || params.type === 'source' || params.type === 'feedback' ? params.type : 'bug';
  const [type, setType] = useState<ReportType>(initialType);
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState(auth.user?.email ?? '');
  const [includeInfo, setIncludeInfo] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ id: string } | null>(null);

  const version = Constants.expoConfig?.version ?? '1.0.0';
  const place = districtName(getDistrict(district), language);
  const metaLine = `v${version} · ${Platform.OS} · ${place} · ${language.toUpperCase()}`;

  const types: { id: ReportType; label: string }[] = useMemo(() => [
    { id: 'bug', label: t('reportBug') },
    { id: 'story', label: t('reportWrongStory') },
    { id: 'source', label: t('reportBrokenSource') },
    { id: 'feedback', label: t('reportFeedback') },
  ], [t]);

  const openGitHubFallback = () => {
    if (!REPO) return;
    const prefix = type === 'story' && params.storyTitle ? `Story problem: ${params.storyTitle.slice(0, 60)}` : `${type.toUpperCase()} report`;
    const parts = [
      `Type: ${type}`,
      params.storyId ? `Story ID: ${params.storyId}` : '',
      params.storyTitle ? `Story: ${params.storyTitle}` : '',
      params.storySource ? `Publisher: ${params.storySource}` : '',
      includeInfo ? `Environment: ${metaLine}` : '',
      '',
      message.trim() || '(Describe the issue here)',
    ].filter(Boolean);
    Linking.openURL(`${REPO}/issues/new?template=bug_report.yml&title=${encodeURIComponent(prefix)}&body=${encodeURIComponent(parts.join('\n'))}`).catch(() => {});
  };

  const submit = async () => {
    setError(null);
    const trimmed = message.trim();
    if (trimmed.length < 10) return setError(t('reportDetailsHint'));
    setBusy(true);
    try {
      const res = await api.reportProblem({
        type,
        message: trimmed,
        contact: contact.trim() || undefined,
        storyId: params.storyId || undefined,
        storyTitle: params.storyTitle || undefined,
        storySource: params.storySource || undefined,
        districtId: includeInfo ? district : null,
        language: includeInfo ? language : undefined,
        appVersion: includeInfo ? version : undefined,
        platform: includeInfo ? Platform.OS : undefined,
      });
      setSent({ id: res.id });
    } catch (e) {
      setError(e instanceof NetworkError ? t('errorTitle') : e instanceof ApiError ? e.message : t('errorTitle'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Column max={600}>
        <View style={[styles.top, { borderColor: c.border }]}>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '900', flex: 1 }}>{t('reportProblem')}</Text>
          <IconButton icon="close" label={t('close')} onPress={() => router.back()} size={22} />
        </View>

        {sent ? (
          <View style={styles.doneWrap}>
            <View style={[styles.doneIcon, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name="checkmark-circle" size={44} color={c.live} />
            </View>
            <Text style={{ color: c.text, fontSize: 22, fontWeight: '800', textAlign: 'center' }}>{t('reportSubmittedTitle')}</Text>
            <Text style={{ color: c.textMuted, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 320 }}>{t('reportSubmittedBody')}</Text>
            <View style={[styles.refBox, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Kicker>{t('reportRef')}</Kicker>
              <Text style={{ color: c.text, fontSize: 13, fontWeight: '700', marginTop: 2 }} selectable>{sent.id}</Text>
            </View>
            <View style={{ width: '100%', gap: 10, marginTop: 8 }}>
              <PrimaryButton label={t('done')} onPress={() => router.back()} />
            </View>
          </View>
        ) : (
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={{ color: c.textMuted, fontSize: 14.5, lineHeight: 21 }}>{t('reportSub')}</Text>

              {params.storyTitle ? (
                <View style={[styles.storyBox, { backgroundColor: c.surface, borderColor: c.border }]}>
                  <Kicker>{params.storySource || 'Story'}</Kicker>
                  <Text style={{ color: c.text, fontSize: 14, fontWeight: '700', marginTop: 4 }} numberOfLines={2}>{params.storyTitle}</Text>
                </View>
              ) : null}

              <View style={{ gap: 8 }}>
                <Kicker>{t('reportType')}</Kicker>
                <View style={{ gap: 8 }}>
                  {[types.slice(0, 2), types.slice(2, 4)].map((row, idx) => (
                    <View key={idx} style={{ flexDirection: 'row', gap: 8 }}>
                      {row.map((item) => (
                        <Chip key={item.id} small label={item.label} active={type === item.id} onPress={() => setType(item.id)} style={{ flex: 1, justifyContent: 'center', paddingVertical: 8 }} />
                      ))}
                    </View>
                  ))}
                </View>
              </View>

              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Kicker>{t('reportDetails')}</Kicker>
                  <Text style={{ color: c.textFaint, fontSize: 11.5 }}>{message.trim().length}/1000</Text>
                </View>
                <TextInput
                  value={message}
                  onChangeText={setMessage}
                  placeholder={t('reportDetailsPlaceholder')}
                  placeholderTextColor={c.textFaint}
                  multiline
                  maxLength={1000}
                  textAlignVertical="top"
                  style={[styles.textarea, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
                  accessibilityLabel={t('reportDetails')}
                />
              </View>

              <View style={{ gap: 6 }}>
                <Kicker>{t('reportContact')}</Kicker>
                <TextInput
                  value={contact}
                  onChangeText={setContact}
                  placeholder={t('reportContactPlaceholder')}
                  placeholderTextColor={c.textFaint}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={120}
                  style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
                  accessibilityLabel={t('reportContact')}
                />
              </View>

              <View style={[styles.metaPill, { backgroundColor: c.surface, borderColor: c.border, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
                <View style={{ flex: 1 }}>
                  <Kicker>{t('reportIncludeInfo')}</Kicker>
                  <Text style={{ color: includeInfo ? c.textMuted : c.textFaint, fontSize: 12.5, marginTop: 2 }}>{metaLine}</Text>
                </View>
                <Switch
                  value={includeInfo}
                  onValueChange={setIncludeInfo}
                  trackColor={{ true: c.brand, false: c.isDark ? '#3A3A3C' : '#D1D1D6' }}
                  thumbColor="#FFFFFF"
                  ios_backgroundColor={c.isDark ? '#3A3A3C' : '#D1D1D6'}
                  accessibilityLabel={t('reportIncludeInfo')}
                />
              </View>

              {error ? (
                <View style={[styles.errBox, { backgroundColor: c.brandSoft, borderColor: c.brand }]}>
                  <Text style={{ color: c.brand, fontSize: 13.5, fontWeight: '700' }}>{error}</Text>
                </View>
              ) : null}

              <PrimaryButton label={t('reportSubmit')} icon="send-outline" onPress={submit} loading={busy} />

              {REPO ? (
                <Pressable onPress={openGitHubFallback} accessibilityRole="link" style={{ alignItems: 'center', paddingVertical: 8 }}>
                  <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' }}>{t('reportGitHubAlt')}</Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </Column>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  storyBox: { padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2 },
  textarea: { minHeight: 124, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2, fontSize: 15, lineHeight: 21 },
  input: { paddingHorizontal: space.md, paddingVertical: 11, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2, fontSize: 15 },
  metaPill: { padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2 },
  errBox: { padding: space.md, borderRadius: radius.md, borderLeftWidth: 3 },
  doneWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  doneIcon: { width: 72, height: 72, borderRadius: radius.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  refBox: { width: '100%', padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2, alignItems: 'center' },
});
