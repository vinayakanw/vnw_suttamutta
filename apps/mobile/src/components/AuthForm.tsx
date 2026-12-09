import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError, NetworkError } from '../lib/api';
import { useAuth } from '../state/auth';
import { useT } from '../state/settings';
import { AuthStage } from './AuthStage';

// Black and white only: the page is printed on newsprint, so it ignores the app theme and never uses the brand red.
const INK = '#111111', GRAY = '#555555', FIELD = '#111111';

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const t = useT();
  const router = useRouter();
  const auth = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const login = mode === 'login';

  const submit = async () => {
    setError(null);
    if (!login && !name.trim()) return setError(t('name'));
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t('email'));
    if (password.length < 8 && !login) return setError(t('passwordHint'));
    setBusy(true);
    try {
      if (login) await auth.login(email.trim(), password); else await auth.signup(name.trim(), email.trim(), password);
      router.replace('/');
    } catch (e) {
      setError(e instanceof NetworkError ? t('errorTitle') : e instanceof ApiError ? (e.code === 'ACCOUNTS_DISABLED' ? t('accountsOff') : e.message) : t('errorTitle'));
    } finally { setBusy(false); }
  };

  const field = (label: string, value: string, set: (v: string) => void, extra: object = {}) => (
    <View style={{ marginTop: 10 }}>
      <Text style={styles.kicker}>{label}</Text>
      <TextInput value={value} onChangeText={set} accessibilityLabel={label} autoCapitalize="none" autoCorrect={false} placeholderTextColor="#999" style={styles.input} {...extra} />
    </View>
  );

  return (
    <AuthStage onClose={() => router.back()} closeLabel={t('close')}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%', paddingHorizontal: 2 }}>
        <Text style={styles.kicker}>{t('authKicker')}</Text>
        <View style={styles.rule} />
        <Text style={styles.title}>{login ? t('signIn') : t('signUp')}</Text>
        <Text style={styles.sub}>{login ? t('authSubIn') : t('authSubUp')}</Text>
        {!login ? field(t('name'), name, setName, { autoCapitalize: 'words', textContentType: 'name' }) : null}
        {field(t('email'), email, setEmail, { keyboardType: 'email-address', textContentType: 'emailAddress', autoComplete: 'email' })}
        {field(t('password'), password, setPassword, { secureTextEntry: true, textContentType: login ? 'password' : 'newPassword' })}
        {!login ? <Text style={styles.hint}>{t('passwordHint')}</Text> : null}
        {error ? <View style={styles.error} accessibilityLiveRegion="polite"><Text style={styles.errorText}>{error}</Text></View> : null}
        <Pressable onPress={submit} disabled={busy} accessibilityRole="button" accessibilityLabel={login ? t('signIn') : t('signUp')} style={[styles.button, { opacity: busy ? 0.6 : 1 }]}>
          <Text style={styles.buttonText}>{busy ? '…' : login ? t('signIn') : t('signUp')}</Text>
        </Pressable>
        <Pressable onPress={() => router.replace(login ? '/auth/signup' : '/auth/login')} accessibilityRole="link" style={{ alignItems: 'center', paddingTop: 12 }}>
          <Text style={{ color: GRAY, fontSize: 13.5, textAlign: 'center' }}>{login ? t('noAccount') : t('haveAccount')} <Text style={{ color: INK, fontWeight: '900', textDecorationLine: 'underline' }}>{login ? t('signUp') : t('signIn')}</Text></Text>
        </Pressable>
      </KeyboardAvoidingView>
    </AuthStage>
  );
}

const styles = StyleSheet.create({
  kicker: { color: GRAY, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.3, textTransform: 'uppercase' },
  rule: { height: 2, width: 38, backgroundColor: INK, marginTop: 8 },
  title: { color: INK, fontSize: 30, fontWeight: '900', letterSpacing: -0.6, fontFamily: 'Georgia', marginTop: 8 },
  sub: { color: GRAY, fontSize: 13, lineHeight: 18, marginTop: 4 },
  input: { color: INK, fontSize: 16, paddingVertical: 9, paddingHorizontal: 0, borderBottomWidth: 1.5, borderBottomColor: FIELD, width: '100%' },
  hint: { color: GRAY, fontSize: 11.5, marginTop: 4 },
  error: { marginTop: 12, padding: 10, backgroundColor: '#EFEFEF', borderLeftWidth: 3, borderLeftColor: INK, width: '100%' },
  errorText: { color: INK, fontSize: 13, fontWeight: '700' },
  button: { marginTop: 18, backgroundColor: INK, paddingVertical: 15, alignItems: 'center', justifyContent: 'center', borderRadius: 4, minHeight: 50, width: '100%' },
  buttonText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800', letterSpacing: 0.6 },
});
