// OS-level notifications (when the app is closed) are OPTIONAL and provider-based so the default build has no
// native dependency. See docs/notifications.md for the ~30-line expo-notifications provider.
import type { Lang, NotificationPrefs } from '../types';
import { api } from './api';

export interface PushProvider {
  /** Ask permission and return this device's push token, or null if the user declined. */
  register(): Promise<string | null>;
  /** Called when the user taps a notification while the app is running or in the background. Returns an unsubscribe fn. */
  subscribeOpen?(handler: (data: unknown) => void): () => void;
  /** The notification that cold-started the app, if any. */
  getInitialOpen?(): Promise<unknown | null>;
}

let provider: PushProvider | null = null;
let lastToken: string | null = null;

export const setPushProvider = (p: PushProvider | null) => { provider = p; };
export const isPushAvailable = () => provider !== null;

/** Keep the server's copy of this device's preferences in step with the app. Safe to call often; never throws. */
export async function syncPush(args: { prefs: NotificationPrefs; districtId: string | null; language: Lang }): Promise<boolean> {
  if (!provider) return false;
  try {
    if (!args.prefs.enabled || !args.prefs.push) {
      if (lastToken) { await api.unregisterDevice(lastToken); lastToken = null; }
      return false;
    }
    const token = lastToken ?? (await provider.register());
    if (!token) return false;
    lastToken = token;
    await api.registerDevice({
      token, districtId: args.districtId, language: args.language,
      prefs: { categories: args.prefs.categories, breakingOnly: args.prefs.breakingOnly, quietHours: args.prefs.quietHours, tzOffsetMin: -new Date().getTimezoneOffset() },
    });
    return true;
  } catch { return false; }
}

export const getPushProvider = () => provider;
