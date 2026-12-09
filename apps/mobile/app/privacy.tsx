import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { REPO_URL as REPO } from '../src/lib/config';
import { useSettings, useT, useTheme } from '../src/state/settings';
import { Column } from '../src/components/Column';
import { BrandWordmark } from '../src/components/LiveBar';
import { IconButton, PrimaryButton, type IconName } from '../src/components/ui';
import { radius, space } from '../src/theme/tokens';

interface SectionItem {
  icon: IconName;
  title: string;
  body: string;
  accent?: boolean;
}

const EN_SECTIONS: SectionItem[] = [
  {
    icon: 'phone-portrait-outline',
    title: 'What stays on your phone',
    body: 'Your chosen district, language, theme, text size, Data Saver preference, liked stories, saved bookmarks, and cached offline articles are stored only on your device. Uninstalling the app removes them completely.',
  },
  {
    icon: 'person-circle-outline',
    title: 'Optional member accounts',
    body: 'You can read all news freely as a Guest. If you choose to create an account, we store your name, email, a salted scrypt password hash (never plain text), district, and language to sync your preferences across devices.',
  },
  {
    icon: 'notifications-outline',
    title: 'Notifications & problem reports',
    body: 'If you enable push notifications, your push token, district, language, selected topics, and timezone offset are stored to send matching alerts. If you submit a problem report, your message, optional contact, and optional app/district info are saved to resolve the issue.',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'What we never collect or do',
    body: 'No ads, no analytics trackers, no cross-app tracking, and no selling or sharing of personal data. We never read your GPS location, contacts, microphone, or photos — your district is always selected manually by you.',
    accent: true,
  },
  {
    icon: 'newspaper-outline',
    title: 'Publishers & external links',
    body: 'Headlines, summaries, images, and video links come from public publisher RSS/Atom and official YouTube channel feeds. Tapping "Read full story" opens the publisher’s website, which is governed by its own privacy policy.',
  },
  {
    icon: 'trash-outline',
    title: 'Your controls & account deletion',
    body: 'You can clear cached stories anytime in You → Clear stored stories, switch back to Guest mode by signing out, or permanently delete your account and server data immediately via You → Delete account.',
  },
];

const KN_SECTIONS: SectionItem[] = [
  {
    icon: 'phone-portrait-outline',
    title: 'ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿಯೇ ಉಳಿಯುವ ಮಾಹಿತಿ',
    body: 'ನಿಮ್ಮ ಜಿಲ್ಲೆ, ಭಾಷೆ, ಥೀಮ್, ಅಕ್ಷರ ಗಾತ್ರ, ಡೇಟಾ ಉಳಿತಾಯ, ಇಷ್ಟಪಟ್ಟ ಮತ್ತು ಉಳಿಸಿದ ಸುದ್ದಿಗಳು ಹಾಗೂ ಆಫ್‌ಲೈನ್ ಸುದ್ದಿಗಳು ನಿಮ್ಮ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಉಳಿಯುತ್ತವೆ. ಆ್ಯಪ್ ಅಳಿಸಿದರೆ ಎಲ್ಲವೂ ತೆಗೆದುಹಾಕಲ್ಪಡುತ್ತದೆ.',
  },
  {
    icon: 'person-circle-outline',
    title: 'ಐಚ್ಛಿಕ ಖಾತೆ ಮಾಹಿತಿ',
    body: 'ನೀವು ಅತಿಥಿಯಾಗಿ (Guest) ಉಚಿತವಾಗಿ ಸುದ್ದಿ ಓದಬಹುದು. ಖಾತೆ ತೆರೆದರೆ ಮಾತ್ರ, ನಿಮ್ಮ ಹೆಸರು, ಇಮೇಲ್, ಸುರಕ್ಷಿತ scrypt ಪಾಸ್‌ವರ್ಡ್ ಹ್ಯಾಶ್, ಜಿಲ್ಲೆ ಮತ್ತು ಭಾಷೆಯನ್ನು ಇತರ ಸಾಧನಗಳಲ್ಲಿ ಸಿಂಕ್ ಮಾಡಲು ಉಳಿಸಲಾಗುತ್ತದೆ.',
  },
  {
    icon: 'notifications-outline',
    title: 'ಅಧಿಸೂಚನೆಗಳು ಮತ್ತು ದೋಷ ವರದಿಗಳು',
    body: 'ಫೋನ್ ಅಧಿಸೂಚನೆ ಆನ್ ಮಾಡಿದರೆ ಮಾತ್ರ ನಿಮ್ಮ ಪುಶ್ ಟೋಕನ್, ಜಿಲ್ಲೆ, ಭಾಷೆ ಮತ್ತು ಆಯ್ಕೆಗಳು ಉಳಿಯುತ್ತವೆ. ಸಮಸ್ಯೆ ವರದಿ ಕಳುಹಿಸಿದಾಗ, ನಿಮ್ಮ ಸಂದೇಶ, ಐಚ್ಛಿಕ ಸಂಪರ್ಕ ಮತ್ತು ಆ್ಯಪ್ ಮಾಹಿತಿ ಸಮಸ್ಯೆ ಸರಿಪಡಿಸಲು ಉಳಿಯುತ್ತದೆ.',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'ನಾವು ಎಂದಿಗೂ ಸಂಗ್ರಹಿಸದ ಮಾಹಿತಿ',
    body: 'ಯಾವುದೇ ಜಾಹೀರಾತುಗಳು, ಟ್ರ್ಯಾಕರ್‌ಗಳು ಅಥವಾ ಡೇಟಾ ಮಾರಾಟವಿಲ್ಲ. ನಾವು ನಿಮ್ಮ GPS ಸ್ಥಳ, ಸಂಪರ್ಕಗಳು, ಮೈಕ್ರೊಫೋನ್ ಅಥವಾ ಫೋಟೋಗಳನ್ನು ಎಂದಿಗೂ ಓದುವುದಿಲ್ಲ — ಜಿಲ್ಲೆಯನ್ನು ನೀವೇ ಆಯ್ಕೆ ಮಾಡುತ್ತೀರಿ.',
    accent: true,
  },
  {
    icon: 'newspaper-outline',
    title: 'ಪ್ರಕಾಶಕರು ಮತ್ತು ಬಾಹ್ಯ ಲಿಂಕ್‌ಗಳು',
    body: 'ಸುದ್ದಿಗಳು ಸಾರ್ವಜನಿಕ ಪ್ರಕಾಶಕರ RSS/Atom ಮತ್ತು ಅಧಿಕೃತ YouTube ಫೀಡ್‌ಗಳಿಂದ ಬರುತ್ತವೆ. ಪೂರ್ಣ ಸುದ್ದಿ ಓದಲು ಒತ್ತಿದಾಗ ಪ್ರಕಾಶಕರ ತಾಣ ತೆರೆಯುತ್ತದೆ; ಅಲ್ಲಿ ಅವರ ಗೌಪ್ಯತಾ ನೀತಿ ಅನ್ವಯವಾಗುತ್ತದೆ.',
  },
  {
    icon: 'trash-outline',
    title: 'ನಿಮ್ಮ ನಿಯಂತ್ರಣ ಮತ್ತು ಖಾತೆ ಅಳಿಸುವಿಕೆ',
    body: 'ನೀವು → ಉಳಿಸಿದ ಸುದ್ದಿಗಳನ್ನು ಅಳಿಸಿ ಮೂಲಕ ಆಫ್‌ಲೈನ್ ಸಂಗ್ರಹ ಅಳಿಸಬಹುದು, ಲಾಗ್ ಔಟ್ ಆಗಬಹುದು, ಅಥವಾ ನೀವು → ಖಾತೆ ಅಳಿಸಿ ಮೂಲಕ ನಿಮ್ಮ ಖಾತೆಯನ್ನು ತಕ್ಷಣ ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬಹುದು.',
  },
];

export default function PrivacyScreen() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const { language } = useSettings();
  const isKn = language === 'kn';
  const sections = isKn ? KN_SECTIONS : EN_SECTIONS;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Column max={640}>
        <View style={[styles.top, { borderColor: c.border }]}>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '900', flex: 1 }}>{t('privacy')}</Text>
          <IconButton icon="close" label={t('close')} onPress={() => router.back()} size={22} />
        </View>

        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl }} showsVerticalScrollIndicator={false}>
          <View style={[styles.hero, { backgroundColor: c.surface, borderColor: c.border }]}>
            <BrandWordmark size={24} />
            <Text style={{ color: c.textMuted, fontSize: 12.5, fontWeight: '700', marginTop: 8 }}>{t('privacyUpdated')}</Text>
            <Text style={{ color: c.text, fontSize: 15, lineHeight: 22, fontWeight: '600', marginTop: 8 }}>
              {isKn
                ? 'ಸುತ್ತಮುತ್ತ ಆ್ಯಪ್ ನಿಮ್ಮ ಗೌಪ್ಯತೆಯನ್ನು ಗೌರವಿಸುತ್ತದೆ — ಕನಿಷ್ಠ ಮಾಹಿತಿ, ಜಾಹೀರಾತು ರಹಿತ ಮತ್ತು ಸುರಕ್ಷಿತ ಅನುಭವ.'
                : 'Suttamutta is built to need as little personal data as possible — private by default, ad-free, and transparent.'}
            </Text>
          </View>

          {sections.map((item) => (
            <View
              key={item.title}
              style={[
                styles.card,
                {
                  backgroundColor: item.accent ? c.brandSoft : c.surface,
                  borderColor: item.accent ? c.brand : c.border,
                },
              ]}
            >
              <View style={styles.cardHead}>
                <View style={[styles.iconTile, { backgroundColor: item.accent ? c.brand : c.bg }]}>
                  <Ionicons name={item.icon} size={18} color={item.accent ? '#FFFFFF' : c.text} />
                </View>
                <Text style={{ color: item.accent ? c.brand : c.text, fontSize: 16, fontWeight: '800', flex: 1 }}>{item.title}</Text>
              </View>
              <Text style={{ color: c.textMuted, fontSize: 14, lineHeight: 21, marginTop: 8 }}>{item.body}</Text>
            </View>
          ))}

          <View style={{ gap: 10, marginTop: space.xs }}>
            <PrimaryButton label={t('privacyAsk')} icon="chatbubble-ellipses-outline" onPress={() => router.push({ pathname: '/report', params: { type: 'feedback' } })} />
            {REPO ? (
              <Pressable onPress={() => Linking.openURL(`${REPO}/blob/main/docs/privacy-policy.md`).catch(() => {})} accessibilityRole="link" style={{ alignItems: 'center', paddingVertical: 8 }}>
                <Text style={{ color: c.textMuted, fontSize: 13.5, fontWeight: '700', textDecorationLine: 'underline' }}>{t('privacyViewRepo')}</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </Column>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  hero: { padding: space.lg, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2 },
  card: { padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTile: { width: 32, height: 32, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
