import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { Avatar, Chip, Kicker, PrimaryButton, ScreenTitle, SettingRow, Sheet } from '../../src/components/ui';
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

  const refreshCount = useCallback(() => { countCachedStories().then(setCached); }, []);
  useEffect(refreshCount, [refreshCount]);

  const openSources = async () => { setSrcOpen(true); try { setSources((await api.sources()).sources); } catch { setSources([]); } };
  const clear = async () => { await removeKeys('feed:'); refreshCount(); Alert.alert(t('cleared')); };
  const confirmDelete = () => {
    Alert.alert(t('deleteAccount'), t('deleteAccountConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('deleteAccount'), style: 'destructive', onPress: async () => { try { await auth.deleteAccount(); Alert.alert(t('deletedAccount')); } catch { Alert.alert(t('errorTitle')); } } },
    ]);
  };
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const themes: [ThemeMode, 'themeSystem' | 'themeLight' | 'themeDark'][] = [['system', 'themeSystem'], ['light', 'themeLight'], ['dark', 'themeDark']];
  const sizes: [0 | 1 | 2, 'sizeNormal' | 'sizeLarge' | 'sizeXL'][] = [[0, 'sizeNormal'], [1, 'sizeLarge'], [2, 'sizeXL']];
  const toggleTopic = (id: (typeof CATEGORY_LIST)[number]['id']) => s.setNotifications({ categories: n.categories.includes(id) ? n.categories.filter((x) => x !== id) : [...n.categories, id] });
  const sw = (value: boolean, onChange: (v: boolean) => void, label: string) => <Switch value={value} onValueChange={onChange} trackColor={{ true: c.text, false: c.border }} thumbColor={c.bg} accessibilityLabel={label} />;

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
                <PrimaryButton label={t('signOut')} tone="neutral" onPress={auth.logout} style={{ flex: 1 }} />
                <PrimaryButton label={t('deleteAccount')} tone="neutral" onPress={confirmDelete} style={{ flex: 1 }} />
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
              <View style={{ paddingVertical: 14, gap: 10 }}>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{t('notifTopics')}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Chip small label={t('all')} active={n.categories.length === 0} onPress={() => s.setNotifications({ categories: [] })} />
                  {CATEGORY_LIST.map((x) => <Chip key={x.id} small label={x[s.language]} active={n.categories.includes(x.id)} onPress={() => toggleTopic(x.id)} />)}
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
          <View style={{ paddingVertical: 14, gap: 10 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{t('language')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Chip label="English" active={s.language === 'en'} onPress={() => s.update({ language: 'en' })} />
              <Chip label="ಕನ್ನಡ" active={s.language === 'kn'} onPress={() => s.update({ language: 'kn' })} />
            </View>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '600', marginTop: 8 }}>{t('theme')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>{themes.map(([id, k]) => <Chip key={id} label={t(k)} active={s.theme === id} onPress={() => s.update({ theme: id })} />)}</View>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '600', marginTop: 8 }}>{t('textSize')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>{sizes.map(([id, k]) => <Chip key={id} label={t(k)} active={s.textScale === id} onPress={() => s.update({ textScale: id })} />)}</View>
          </View>
          <SettingRow icon="cellular-outline" label={s.language === 'kn' ? 'ಡೇಟಾ ಉಳಿತಾಯ' : 'Data saver'} value={s.language === 'kn' ? 'ಫೋಟೋಗಳನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡುವುದಿಲ್ಲ' : 'Skip photos to save mobile data'} right={sw(s.dataSaver, (v) => s.update({ dataSaver: v }), 'Data saver')} />
          {s.mutedSources.length ? <SettingRow icon="eye-off-outline" label={s.language === 'kn' ? 'ಮರೆಮಾಡಿದ ಮೂಲಗಳು' : 'Hidden sources'} value={s.mutedSources.join(', ')} onPress={() => s.update({ mutedSources: [] })} right={<Text style={{ color: c.brand, fontWeight: '800' }}>{t('reset')}</Text>} /> : null}

          <Kicker color={c.text} style={{ marginTop: space.xl }}>{t('offlineData')}</Kicker>
          <View style={{ height: 2, backgroundColor: c.border, marginTop: 4 }} />
          <SettingRow icon="cloud-download-outline" label={t('cachedStories', { n: cached })} onPress={clear} value={t('clearCache')} />
          <SettingRow icon="radio-outline" label={t('transparency')} value={t('transparencyHint')} onPress={openSources} />

          <View style={{ marginTop: space.lg, padding: space.lg, borderRadius: radius.md, backgroundColor: c.brandSoft }}>
            <Text style={{ color: c.brand, fontWeight: '900', fontSize: 15 }}>{t('accuracyTitle')}</Text>
            <Text style={{ color: c.textMuted, fontSize: 14.5, lineHeight: 22, marginTop: 6 }}>{t('accuracyBody')}</Text>
          </View>

          <SettingRow icon="shield-checkmark-outline" label={t('privacy')} onPress={() => Linking.openURL(`${REPO}/blob/main/docs/privacy-policy.md`)} />
          <SettingRow icon="logo-github" label={t('openSource')} onPress={() => Linking.openURL(REPO)} />
          <SettingRow icon="help-circle-outline" label={t('reportProblem')} onPress={() => Linking.openURL(`${REPO}/issues/new/choose`)} />
          <Text style={{ color: c.textFaint, textAlign: 'center', marginTop: space.lg, fontSize: 12 }}>Suttamutta · {t('version', { v: version })} · {online ? t('live') : t('offline')}</Text>
        </ScrollView>
      </Column>

      <DistrictSheet visible={districtOpen} onClose={() => setDistrictOpen(false)} selected={s.district} onSelect={(id) => { s.update({ district: id, scope: 'district' }); }} />
      <Sheet visible={srcOpen} onClose={() => setSrcOpen(false)} title={t('transparency')} tall>
        <ScrollView>
          {sources === null ? <Text style={{ color: c.textMuted, padding: space.lg }}>{t('loading')}</Text> : null}
          {sources?.length === 0 ? <Text style={{ color: c.textMuted, padding: space.lg }}>{t('errorTitle')}</Text> : null}
          {sources?.map((x) => (
            <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderColor: c.border }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: x.ok === true ? c.live : x.ok === false ? c.danger : c.textFaint }} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 14 }}>{x.name} · {x.lang === 'kn' ? 'ಕನ್ನಡ' : 'English'}</Text>
                <Text style={{ color: c.textMuted, fontSize: 12 }}>{x.ok === true ? `${t('statusOk')} · ${x.lastItems}` : x.ok === false ? t('statusDown') : t('statusUnknown')}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      </Sheet>
    </SafeAreaView>
  );
}
