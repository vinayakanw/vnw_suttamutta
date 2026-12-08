import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { StoryVideo } from '../types';
import { videoSource } from '../lib/video';

/** Plays the publisher's video (file or YouTube) full-bleed behind a reel. Touches pass through to the reel's gestures. */
export const ReelVideo = memo(function ReelVideo({ video, muted }: { video: StoryVideo; muted: boolean }) {
  const source = useMemo(() => videoSource(video, muted), [video, muted]);
  if (!source) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <WebView
        source={source as any} style={{ flex: 1, backgroundColor: '#000' }}
        originWhitelist={['https://*', 'about:*']} javaScriptEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false} bounces={false} allowsFullscreenVideo={false} setSupportMultipleWindows={false}
      />
    </View>
  );
});
