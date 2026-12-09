import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import type { SourceHealth, ThemeMode } from '../../src/types';
import { api } from '../../src/lib/api';
import { countCachedStories, removeKeys } from '../../src/lib/storage';
import { isPushAvailable } from '../../src/lib/push';
import { CATEGORY_LIST } from '../../src/lib/categories';
import { getDistrict, districtName } from '../../src/data/regions';
import { useAuth } from '../../src/state/auth';
import { useConnectivity } from '../../src/state/connectivity';
import { useSettings, useT, useTheme } from '../../src/state/settings';
import { Avatar, Chip, Kicker, PrimaryButton, ScreenTitle, SettingRow, Sheet, type IconName } from '../../src/components/ui';
import { DistrictSheet } from '../../src/components/DistrictPicker';
import { Column } from '../../src/components/Column';
import { space, radius } from '../../src/theme/tokens';
import { REPO_URL as REPO } from '../../src/lib/config';



export default function YouScreen() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const s = useSettings();
  const n = s.notifications;
  const auth = useAuth();
  const { online } = useConnectivity();
  const [districtOpen, setDistrictOpen] = useState(false);
  const [srcOpen, setSrcOpen] = useState(false);
  const [sources, setSources] = useState<SourceHealth[] | null>(null);
  const [cached, setCached] = useState(0);
  const [deleting, setDeleting] = useState(false);

  const refreshCount = useCallback(() => { countCachedStories().then(setCached); }, []);
  useFocusEffect(useCallback(() => { refreshCount(); }, [refreshCount]));

  const notify = (msg: string) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.alert(msg);
    else Alert.alert(msg);
  };
  const loadSources = async () => { setSources(null); try { setSources((await api.sources()).sources); } catch { setSources([]); } };
  const openSources = () => { setSrcOpen(true); loadSources(); };
  const clear = async () => { await removeKeys('feed:'); refreshCount(); notify(t('cleared')); };
  const runDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try { await auth.deleteAccount(); notify(t('deletedAccount')); }
    catch { notify(t('errorTitle')); }
    finally { setDeleting(false); }
  };
  const confirmDelete = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`${t('deleteAccount')}\n\n${t('deleteAccountConfirm')}`)) runDelete();
      return;
    }
    Alert.alert(t('deleteAccount'), t('deleteAccountConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('deleteAccount'), style: 'destructive', onPress: runDelete },
    ]);
  };
  const openUrl = (url: string) => {
    if (!REPO) return notify(t('errorTitle'));
    Linking.openURL(url).catch(() => notify(t('errorTitle')));
  };
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const themes: [ThemeMode, 'themeSystem' | 'themeLight' | 'themeDark'][] = [['system', 'themeSystem'], ['light', 'themeLight'], ['dark', 'themeDark']];
  const sizes: [0 | 1 | 2, 'sizeNormal' | 'sizeLarge' | 'sizeXL'][] = [[0, 'sizeNormal'], [1, 'sizeLarge'], [2, 'sizeXL']];
  const toggleTopic = (id: (typeof CATEGORY_LIST)[number]['id']) => s.setNotifications({ categories: n.categories.includes(id) ? n.categories.filter((x) => x !== id) : [...n.categories, id] });
  const topicItems = [{ id: null as (typeof CATEGORY_LIST)[number]['id'] | null, label: t('all') }, ...CATEGORY_LIST.map((x) => ({ id: x.id, label: x[s.language] }))];
  const topicRows = [0, 3, 6, 9].map((i) => topicItems.slice(i, i + 3));
  const sw = (value: boolean, onChange: (v: boolean) => void, label: string) => (
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ true: c.brand, false: c.isDark ? '#3A3A3C' : '#D1D1D6' }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={c.isDark ? '#3A3A3C' : '#D1D1D6'}
      accessibilityLabel={label}
    />
  );
  const segChipStyle = { flex: 1, justifyContent: 'center' as const, paddingHorizontal: 6 };
  const rowHeader = (icon: IconName, title: string, rightText?: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ width: 34, height: 34, borderRadius: radius.md, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={18} color={c.text} />
      </View>
      <Text style={{ color: c.text, fontSize: 16, fontWeight: '600', flex: 1 }}>{title}</Text>
      {rightText ? <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '600' }}>{rightText}</Text> : null}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Column>
        <ScreenTitle>{t('tabYou')}</ScreenTitle>
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl * 2 }} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: space.md }}>
            <Avatar name={auth.user?.name ?? t('guest')} size={46} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{auth.user?.name ?? t('guest')}</Text>
              <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2 }}>{auth.user?.email ?? t('guestHint')}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {auth.user ? (
              <>
                <PrimaryButton label={t('signOut')} tone="neutral" onPress={auth.logout} disabled={deleting} style={{ flex: 1 }} />
                <PrimaryButton label={t('deleteAccount')} tone="neutral" onPress={confirmDelete} loading={deleting} style={{ flex: 1 }} />
              </>
            ) : (
              <>
                <PrimaryButton label={t('signIn')} onPress={() => router.push('/auth/login')} style={{ flex: 1 }} />
                <PrimaryButton label={t('signUp')} tone="neutral" onPress={() => router.push('/auth/signup')} style={{ flex: 1 }} />
              </>
            )}
          </View>

          <Kicker color={c.text} style={{ marginTop: space.xl }}>{t('notifSection')}</Kicker>
          <View style={{ height: 2, backgroundColor: c.border, marginTop: 4 }} />
          <SettingRow icon="notifications-outline" label={t('notifEnabled')} value={t('notifEnabledHint')} right={sw(n.enabled, (v) => s.setNotifications({ enabled: v }), t('notifEnabled'))} />
          {n.enabled ? (
            <View>
              <View style={{ paddingVertical: 14, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: c.border }}>
                {rowHeader('pricetags-outline', t('notifTopics'), n.categories.length === 0 ? t('all') : String(n.categories.length))}
                <View style={{ gap: 8 }}>
                  {topicRows.map((row, ri) => (
                    <View key={ri} style={{ flexDirection: 'row', gap: 8 }}>
                      {row.map((item) => {
                        const active = item.id === null ? n.categories.length === 0 : n.categories.includes(item.id);
                        return (
                          <Chip
                            key={item.id ?? 'all'}
                            small
                            label={item.label}
                            active={active}
                            onPress={() => item.id === null ? s.setNotifications({ categories: [] }) : toggleTopic(item.id)}
                            style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 7 }}
                          />
                        );
                      })}
                    </View>
                  ))}
                </View>
              </View>
              <SettingRow icon="alert-circle-outline" label={t('importantOnly')} value={t('importantOnlyHint')} right={sw(n.breakingOnly, (v) => s.setNotifications({ breakingOnly: v }), t('importantOnly'))} />
              <SettingRow icon="phone-portrait-outline" label={t('notifHaptic')} right={sw(n.haptic, (v) => s.setNotifications({ haptic: v }), t('notifHaptic'))} />
              <SettingRow icon="moon-outline" label={t('notifQuiet')} value={t('notifQuietHint')} right={sw(n.quietHours, (v) => s.setNotifications({ quietHours: v }), t('notifQuiet'))} />
              {isPushAvailable() ? <SettingRow icon="notifications-circle-outline" label={t('notifPush')} value={t('notifPushHint')} right={sw(n.push, (v) => s.setNotifications({ push: v }), t('notifPush'))} /> : null}
            </View>
          ) : null}

          <Kicker color={c.text} style={{ marginTop: space.xl }}>{t('tabYou')}</Kicker>
          <View style={{ height: 2, backgroundColor: c.border, marginTop: 4 }} />
          <SettingRow icon="location-outline" label={t('yourDistrict')} value={districtName(getDistrict(s.district), s.language)} onPress={() => setDistrictOpen(true)} />
          <View style={{ paddingVertical: 14, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: c.border }}>
            {rowHeader('language-outline', t('language'))}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Chip label="English" active={s.language === 'en'} onPress={() => s.update({ language: 'en' })} style={segChipStyle} />
              <Chip label="ಕನ್ನಡ" active={s.language === 'kn'} onPress={() => s.update({ language: 'kn' })} style={segChipStyle} />
            </View>
          </View>
          <View style={{ paddingVertical: 14, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: c.border }}>
            {rowHeader('contrast-outline', t('theme'))}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {themes.map(([id, k]) => <Chip key={id} label={t(k)} active={s.theme === id} onPress={() => s.update({ theme: id })} style={segChipStyle} />)}
            </View>
          </View>
          <View style={{ paddingVertical: 14, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: c.border }}>
            {rowHeader('text-outline', t('textSize'))}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {sizes.map(([id, k]) => <Chip key={id} label={t(k)} active={s.textScale === id} onPress={() => s.update({ textScale: id })} style={segChipStyle} />)}
            </View>
          </View>
          <SettingRow icon="cellular-outline" label={t('dataSaver')} value={t('dataSaverHint')} right={sw(s.dataSaver, (v) => s.update({ dataSaver: v }), t('dataSaver'))} />
          {s.mutedSources.length ? <SettingRow icon="eye-off-outline" label={t('hiddenSources')} value={t('hiddenSourcesCount', { n: s.mutedSources.length })} onPress={() => s.update({ mutedSources: [] })} right={<Text style={{ color: c.brand, fontWeight: '800' }}>{t('reset')}</Text>} /> : null}

          <Kicker color={c.text} style={{ marginTop: space.xl }}>{t('offlineData')}</Kicker>
          <View style={{ height: 2, backgroundColor: c.border, marginTop: 4 }} />
          <SettingRow icon="cloud-download-outline" label={t('cachedStories', { n: cached })} onPress={clear} value={t('clearCache')} />
          <SettingRow icon="radio-outline" label={t('transparency')} value={t('transparencyHint')} onPress={openSources} />

          <View style={{ marginTop: space.md, marginBottom: space.xs, padding: space.md, borderRadius: radius.md, backgroundColor: c.brandSoft, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="shield-checkmark" size={15} color={c.brand} />
              <Text style={{ color: c.brand, fontWeight: '800', fontSize: 13.5 }}>{t('accuracyTitle')}</Text>
            </View>
            <Text style={{ color: c.textMuted, fontSize: 13, lineHeight: 19 }}>{t('accuracyBody')}</Text>
          </View>

          <SettingRow icon="shield-checkmark-outline" label={t('privacy')} onPress={() => openUrl(`${REPO}/blob/main/docs/privacy-policy.md`)} />
          <SettingRow icon="logo-github" label={t('openSource')} value={t('openSourceHint')} onPress={() => openUrl(REPO)} />
          <SettingRow icon="help-circle-outline" label={t('reportProblem')} onPress={() => router.push('/report')} />
          <Text style={{ color: c.textFaint, textAlign: 'center', marginTop: space.lg, fontSize: 12 }}>Suttamutta · {t('version', { v: version })} · {online ? t('live') : t('offline')}</Text>
        </ScrollView>
      </Column>

      <DistrictSheet visible={districtOpen} onClose={() => setDistrictOpen(false)} selected={s.district} onSelect={(id) => { s.update({ district: id }); }} />
      <Sheet visible={srcOpen} onClose={() => setSrcOpen(false)} title={t('transparency')} tall>
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: space.md }}>
          {sources === null ? (
            <View style={{ padding: space.xl, alignItems: 'center', gap: 10 }}>
              <ActivityIndicator color={c.brand} />
              <Text style={{ color: c.textMuted }}>{t('loading')}</Text>
            </View>
          ) : null}
          {sources?.length === 0 ? (
            <View style={{ padding: space.lg, gap: 12, alignItems: 'center' }}>
              <Text style={{ color: c.textMuted, textAlign: 'center' }}>{t('errorTitle')}</Text>
              <PrimaryButton label={t('retry')} icon="refresh" onPress={loadSources} />
            </View>
          ) : null}
          {sources?.map((x) => (
            <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderColor: c.border }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: x.ok === true ? c.live : x.ok === false ? c.danger : c.textFaint }} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 14 }}>{x.name} · {x.lang === 'kn' ? 'ಕನ್ನಡ' : 'English'}</Text>
                <Text style={{ color: c.textMuted, fontSize: 12 }}>
                  {x.ok === true ? `${t('statusOk')} · ${x.lastItems}` : x.ok === false ? `${t('statusDown')}${x.lastError ? ` · ${x.lastError}` : ''}` : t('statusUnknown')}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
      </Sheet>
    </SafeAreaView>
  );
}
