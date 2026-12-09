import React, { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { StoryVideo } from '../types';
import { videoSource } from '../lib/video';

/** Plays the publisher's video (file or YouTube) full-bleed behind a reel. Touches pass through to the reel's gestures. */
export const ReelVideo = memo(function ReelVideo({ video, muted }: { video: StoryVideo; muted: boolean }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const source = useMemo(() => videoSource(video, muted), [video, muted]);
  const webSource = useMemo(() => {
    if (!source) return null;
    if ('uri' in source) return { uri: source.uri, headers: { Referer: 'https://www.youtube-nocookie.com/' } };
    return source;
  }, [source]);

  useEffect(() => {
    setReady(false);
    setFailed(false);
  }, [video.url]);

  if (!webSource || failed) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { opacity: ready ? 1 : 0 }]} pointerEvents="none">
      <WebView
        source={webSource as any} style={{ flex: 1, backgroundColor: 'transparent' }}
        originWhitelist={['https://*', 'about:*']} javaScriptEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false} bounces={false} allowsFullscreenVideo={false} setSupportMultipleWindows={false}
        onLoadEnd={() => setReady(true)}
        onError={() => setFailed(true)}
        onHttpError={() => setFailed(true)}
        onRenderProcessGone={() => setFailed(true)}
      />
    </View>
  );
});
