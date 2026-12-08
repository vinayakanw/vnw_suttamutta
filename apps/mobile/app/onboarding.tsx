import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSettings, useT, useTheme } from '../src/state/settings';
import { DistrictList } from '../src/components/DistrictPicker';
import { BrandMark } from '../src/components/BrandMark';
import { Column } from '../src/components/Column';
import { Chip, Kicker, PrimaryButton } from '../src/components/ui';
import { space } from '../src/theme/tokens';

export default function Onboarding() {
  const c = useTheme();
  const t = useT();
  const router = useRouter();
  const { language, district, update } = useSettings();
  const [picked, setPicked] = useState<string | null>(district);

  const finish = (id: string | null) => {
    update({ onboarded: true, district: id, scope: id ? 'district' : 'state' });
    router.replace('/');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Column>
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Text style={{ color: c.text, fontSize: 32, fontWeight: '900', letterSpacing: -1 }}>Suttamutta</Text>
            <View style={{ marginTop: 7 }}><BrandMark width={24} /></View>
            <Text style={{ color: c.textMuted, fontSize: 15, fontWeight: '700', marginLeft: 4, marginTop: 6 }}>ಸುತ್ತಮುತ್ತ</Text>
          </View>
          <Text style={{ color: c.text, fontSize: 23, fontWeight: '800', lineHeight: 29, marginTop: space.lg }}>{t('welcomeTitle')}</Text>
          <Text style={{ color: c.textMuted, fontSize: 15, lineHeight: 22, marginTop: 6 }}>{t('welcomeSub')}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <Chip label="English" active={language === 'en'} onPress={() => update({ language: 'en' })} />
            <Chip label="ಕನ್ನಡ" active={language === 'kn'} onPress={() => update({ language: 'kn' })} />
          </View>
          <Kicker color={c.text} style={{ marginTop: space.lg, marginBottom: 6 }}>{t('chooseDistrict')}</Kicker>
        </View>
        <View style={{ flex: 1, paddingHorizontal: space.lg }}><DistrictList selected={picked} onSelect={setPicked} /></View>
        <View style={{ padding: space.lg, gap: 8 }}>
          <PrimaryButton label={t('continue')} onPress={() => finish(picked)} style={{ opacity: picked ? 1 : 0.4 }} />
          <Pressable onPress={() => finish(null)} accessibilityRole="button" style={{ alignItems: 'center', padding: 8 }}>
            <Text style={{ color: c.textMuted, fontWeight: '700' }}>{t('skipStateWide')}</Text>
          </Pressable>
        </View>
      </Column>
    </SafeAreaView>
  );
}
