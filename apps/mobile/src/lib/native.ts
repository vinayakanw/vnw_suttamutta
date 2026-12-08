import { Linking, Platform, Share } from 'react-native';
import type { Story } from '../types';
import { shareText } from './text';

export async function haptic(kind: 'tap' | 'success' = 'tap') {
  if (Platform.OS === 'web') return;
  try {
    const H = await import('expo-haptics');
    if (kind === 'success') await H.notificationAsync(H.NotificationFeedbackType.Success);
    else await H.selectionAsync();
  } catch { /* haptics unavailable */ }
}

/** Open the ORIGINAL article in an in-app browser: we link to publishers, we do not republish them. */
export async function openOriginal(url: string) {
  try {
    if (Platform.OS === 'web') { await Linking.openURL(url); return; }
    const WB = await import('expo-web-browser');
    await WB.openBrowserAsync(url, { presentationStyle: WB.WebBrowserPresentationStyle.AUTOMATIC });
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
