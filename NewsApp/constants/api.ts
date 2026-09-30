import { Platform } from 'react-native';
import Constants from 'expo-constants';

const LAN_IP = '192.168.1.145';
export const PROD_CLOUD_URL = 'https://news-app-18v9.onrender.com/api';

export const getHost = (): string => {
  // 1. Web browser: use window.location.hostname
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return window.location.hostname;
  }

  // 2. Expo Go / React Native on Mobile device:
  try {
    const hostUri =
      Constants.expoConfig?.hostUri ||
      (Constants as any)?.manifest?.debuggerHost ||
      (Constants as any)?.manifest2?.extra?.expoGo?.debuggerHost;

    if (hostUri) {
      const ip = hostUri.split(':')[0];
      if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
        return ip;
      }
    }
  } catch (e) {
    // ignore
  }

  // 3. Fallback for mobile devices on LAN
  if (Platform.OS !== 'web') {
    return LAN_IP;
  }

  return 'localhost';
};

export const getBaseApiUrl = () => PROD_CLOUD_URL;
export const getSummarizerUrl = () => `http://${getHost()}:5002`;

// Multiple candidate URLs to guarantee connection across any network/device
export const getCandidateApiUrls = (): string[] => {
  const primaryHost = getHost();
  const list = [
    PROD_CLOUD_URL,
    `http://${primaryHost}:5001/api`,
    `http://${LAN_IP}:5001/api`,
    `http://localhost:5001/api`,
    `http://10.0.2.2:5001/api`,
  ];
  return Array.from(new Set(list));
};

export async function apiFetch(endpoint: string, options?: RequestInit): Promise<Response> {
  const candidateUrls = getCandidateApiUrls();
  let lastError: any = null;
  for (const base of candidateUrls) {
    try {
      const fullUrl = `${base}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
      const res = await fetch(fullUrl, options);
      if (res.ok || res.status < 500) {
        return res;
      }
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError || new Error("Network request failed");
}

export const BASE_API_URL = getBaseApiUrl();
export const SUMMARIZER_URL = getSummarizerUrl();
