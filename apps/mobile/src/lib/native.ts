import { Linking, Platform, Share } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import type { Story } from '../types';
import { shareText } from './text';

export function haptic(kind: 'tap' | 'success' = 'tap') {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else void Haptics.selectionAsync();
  } catch { /* haptics unavailable */ }
}

/** Open the ORIGINAL article in an in-app browser: we link to publishers, we do not republish them. */
export async function openOriginal(url: string) {
  try {
    if (Platform.OS === 'web') { await Linking.openURL(url); return; }
    await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.AUTOMATIC });
  } catch { try { await Linking.openURL(url); } catch { /* nothing else to try */ } }
}

export async function shareStory(story: Pick<Story, 'title' | 'url' | 'source'>) {
  try { await Share.share({ message: shareText(story), url: story.url }); } catch { /* user cancelled */ }
}

/** Share today's must-know list as one message: headlines, outlets and links, nothing embellished. */
export async function shareBriefing(title: string, stories: Pick<Story, 'title' | 'url' | 'source'>[]) {
  const body = stories.slice(0, 5).map((s, i) => `${i + 1}. ${s.title} (${s.source.name})\n   ${s.url}`).join('\n\n');
  try { await Share.share({ message: `${title}\n\n${body}\n\nvia Suttamutta` }); } catch { /* user cancelled */ }
}
