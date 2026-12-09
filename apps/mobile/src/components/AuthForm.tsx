import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ApiError, NetworkError } from '../lib/api';
import { haptic } from '../lib/native';
import { useAuth } from '../state/auth';
import { useT } from '../state/settings';
import { flag, radius } from '../theme/tokens';
import { AuthStage } from './AuthStage';

const INK = '#111111';
const MUTED = '#57575C';
const BRAND = '#D62839';

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const t = useT();
  const router = useRouter();
  const auth = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [focused, setFocused] = useState<'name' | 'email' | 'password' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const login = mode === 'login';

  const submit = async () => {
    setError(null);
    if (!login && !name.trim()) return setError(t('name'));
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t('email'));
    if (password.length < 8 && !login) return setError(t('passwordHint'));
    haptic();
    setBusy(true);
    try {
      if (login) await auth.login(email.trim(), password);
      else await auth.signup(name.trim(), email.trim(), password);
      router.replace('/');
    } catch (e) {
      setError(e instanceof NetworkError ? t('errorTitle') : e instanceof ApiError ? (e.code === 'ACCOUNTS_DISABLED' ? t('accountsOff') : e.message) : t('errorTitle'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthStage onClose={() => router.back()} closeLabel={t('close')}>
      <View style={styles.card}>
        <View style={styles.headRow}>
          <Text style={styles.kicker}>{t('authKicker')}</Text>
          <View style={styles.accentBar}>
            <View style={{ flex: 1, backgroundColor: flag.yellow }} />
            <View style={{ flex: 1, backgroundColor: flag.red }} />
          </View>
        </View>

        <Text style={styles.title}>{login ? t('signIn') : t('signUp')}</Text>
        <Text style={styles.sub}>{login ? t('authSubIn') : t('authSubUp')}</Text>

        {!login ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t('name')}</Text>
            <View style={[styles.inputBox, focused === 'name' && styles.inputFocus]}>
              <Ionicons name="person-outline" size={18} color={focused === 'name' ? INK : MUTED} />
              <TextInput
                value={name}
                onChangeText={setName}
                onFocus={() => setFocused('name')}
                onBlur={() => setFocused((f) => (f === 'name' ? null : f))}
                placeholder={t('name')}
                placeholderTextColor="#9A9AA0"
                autoCapitalize="words"
                textContentType="name"
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
                accessibilityLabel={t('name')}
                style={styles.input}
              />
            </View>
          </View>
        ) : null}

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{t('email')}</Text>
          <View style={[styles.inputBox, focused === 'email' && styles.inputFocus]}>
            <Ionicons name="mail-outline" size={18} color={focused === 'email' ? INK : MUTED} />
            <TextInput
              ref={emailRef}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocused('email')}
              onBlur={() => setFocused((f) => (f === 'email' ? null : f))}
              placeholder={t('email')}
              placeholderTextColor="#9A9AA0"
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => passRef.current?.focus()}
              accessibilityLabel={t('email')}
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{t('password')}</Text>
          <View style={[styles.inputBox, focused === 'password' && styles.inputFocus]}>
            <Ionicons name="lock-closed-outline" size={18} color={focused === 'password' ? INK : MUTED} />
            <TextInput
              ref={passRef}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused((f) => (f === 'password' ? null : f))}
              placeholder="••••••••"
              placeholderTextColor="#9A9AA0"
              secureTextEntry={!showPass}
              textContentType={login ? 'password' : 'newPassword'}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={submit}
              accessibilityLabel={t('password')}
              style={styles.input}
            />
            <Pressable
              onPress={() => { haptic(); setShowPass((v) => !v); }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={showPass ? t('hidePassword') : t('showPassword')}
            >
              <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={19} color={MUTED} />
            </Pressable>
          </View>
          {!login ? <Text style={styles.hint}>{t('passwordHint')}</Text> : null}
        </View>

        {error ? (
          <View style={styles.error} accessibilityLiveRegion="polite">
            <Ionicons name="alert-circle-outline" size={17} color={BRAND} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={submit}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={login ? t('signIn') : t('signUp')}
          style={({ pressed }) => [styles.button, busy && { opacity: 0.65 }, pressed && !busy && { opacity: 0.85, transform: [{ scale: 0.985 }] }]}
        >
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>{login ? t('signIn') : t('signUp')}</Text>}
        </Pressable>

        <Pressable
          onPress={() => { haptic(); router.replace(login ? '/auth/signup' : '/auth/login'); }}
          accessibilityRole="link"
          style={({ pressed }) => [styles.switchRow, pressed && { opacity: 0.65 }]}
        >
          <Text style={styles.switchText}>
            {login ? t('noAccount') : t('haveAccount')}{' '}
            <Text style={styles.switchAccent}>{login ? t('signUp') : t('signIn')}</Text>
          </Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => { haptic(); router.back(); }}
        accessibilityRole="button"
        style={({ pressed }) => [styles.guestBtn, pressed && { opacity: 0.65 }]}
      >
        <Text style={styles.guestText}>{t('continueGuest')}</Text>
      </Pressable>
    </AuthStage>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(17, 17, 17, 0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.09,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  kicker: { color: MUTED, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  accentBar: { flexDirection: 'row', width: 32, height: 3, borderRadius: 2, overflow: 'hidden' },
  title: { color: INK, fontSize: 28, fontWeight: '900', letterSpacing: -0.6 },
  sub: { color: MUTED, fontSize: 13.5, lineHeight: 19, marginTop: 4, marginBottom: 8 },
  fieldGroup: { marginTop: 14 },
  label: { color: INK, fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F4F4F6',
    borderWidth: 1.5,
    borderColor: '#E4E4E7',
    borderRadius: radius.md,
    paddingHorizontal: 13,
    minHeight: 50,
  },
  inputFocus: { backgroundColor: '#FFFFFF', borderColor: INK },
  input: { flex: 1, color: INK, fontSize: 15.5, paddingVertical: 11 },
  hint: { color: MUTED, fontSize: 12, marginTop: 5 },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  errorText: { color: BRAND, fontSize: 13, fontWeight: '700', flex: 1 },
  button: {
    marginTop: 20,
    backgroundColor: BRAND,
    borderRadius: radius.md,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: BRAND,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  buttonText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800', letterSpacing: 0.3 },
  switchRow: { alignItems: 'center', paddingTop: 16, paddingBottom: 2 },
  switchText: { color: MUTED, fontSize: 13.5, textAlign: 'center' },
  switchAccent: { color: BRAND, fontWeight: '800' },
  guestBtn: { alignSelf: 'center', marginTop: 16, paddingHorizontal: 16, paddingVertical: 8 },
  guestText: { color: '#3F3F46', fontSize: 13.5, fontWeight: '700', textDecorationLine: 'underline' },
});
