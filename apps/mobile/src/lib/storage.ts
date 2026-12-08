// Safe, versioned persistence. Every read is try/caught: corrupted storage must never crash the app.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const NS = 'sm:v1:';

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(NS + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  try { await AsyncStorage.setItem(NS + key, JSON.stringify(value)); } catch { /* storage full: degrade silently */ }
}

export async function removeKeys(prefix: string): Promise<void> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(NS + prefix));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch { /* ignore */ }
}

export async function countCachedStories(): Promise<number> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(NS + 'feed:'));
    const pairs = await AsyncStorage.multiGet(keys);
    return pairs.reduce((n, [, v]) => n + (v ? (JSON.parse(v).items?.length ?? 0) : 0), 0);
  } catch { return 0; }
}

// Auth token lives in the OS keychain/keystore on native; web falls back to AsyncStorage.
export async function getToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return await AsyncStorage.getItem(NS + 'token');
    const SecureStore = await import('expo-secure-store');
    return await SecureStore.getItemAsync('sm_token');
  } catch { return null; }
}
export async function setToken(token: string | null): Promise<void> {
  try {
    if (Platform.OS === 'web') { token ? await AsyncStorage.setItem(NS + 'token', token) : await AsyncStorage.removeItem(NS + 'token'); return; }
    const SecureStore = await import('expo-secure-store');
    token ? await SecureStore.setItemAsync('sm_token', token) : await SecureStore.deleteItemAsync('sm_token');
  } catch { /* ignore */ }
}
