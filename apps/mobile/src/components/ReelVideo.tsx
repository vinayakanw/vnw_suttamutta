import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { StoryVideo } from '../types';
import { videoSource } from '../lib/video';

const ytCmd = (func: string) =>
  `try{var f=document.querySelector('iframe');(f?f.contentWindow:window).postMessage(JSON.stringify({event:'command',func:'${func}',args:[]}),'*');}catch(e){}true;`;

/** Plays the publisher's video (file or YouTube) cleanly inside the reel frame with caching, preload, and instant mute/play control. */
export const ReelVideo = memo(function ReelVideo({ video, muted, active = true, topInset = 0, bottomInset = 0 }: {
  video: StoryVideo; muted: boolean; active?: boolean; topInset?: number; bottomInset?: number;
}) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const ref = useRef<any>(null);
  // Capture initial mute/autoplay only on mount or video change so toggling mute/active never reloads the player.
  const initialMutedRef = useRef(muted || !active);
  const lastUrlRef = useRef(video.url);
  if (lastUrlRef.current !== video.url) {
    lastUrlRef.current = video.url;
    initialMutedRef.current = muted || !active;
  }

  const source = useMemo(() => videoSource(video, initialMutedRef.current), [video]);
  const webSource = useMemo(() => {
    if (!source) return null;
    if ('uri' in source) return { uri: source.uri, headers: { Referer: 'https://www.youtube-nocookie.com/' } };
    return source;
  }, [source]);

  useEffect(() => {
    setReady(false);
    setFailed(false);
  }, [video.url]);

  const syncState = () => {
    if (!ref.current) return;
    if (video.type === 'youtube') {
      ref.current.injectJavaScript(ytCmd(active ? 'playVideo' : 'pauseVideo') + ytCmd(muted || !active ? 'mute' : 'unMute'));
    } else {
      ref.current.injectJavaScript(`try{var v=document.querySelector('video');if(v){v.muted=${muted || !active};${active ? 'v.play().catch(function(){});' : 'v.pause();'}}}catch(e){}true;`);
    }
  };

  useEffect(() => {
    if (ready) syncState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, muted, ready]);

  if (!webSource || failed) return null;
  const frame = { position: 'absolute' as const, left: 0, right: 0, top: topInset, bottom: bottomInset };
  return (
    <View style={frame} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { opacity: active && ready ? 1 : 0 }]}>
        <WebView
          ref={ref}
          source={webSource as any}
          style={{ flex: 1, backgroundColor: 'transparent' }}
          originWhitelist={['https://*', 'about:*']}
          javaScriptEnabled
          domStorageEnabled
          cacheEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          scrollEnabled={false}
          bounces={false}
          allowsFullscreenVideo={false}
          setSupportMultipleWindows={false}
          onLoad={() => { setReady(true); syncState(); }}
          onError={() => setFailed(true)}
          onHttpError={() => setFailed(true)}
          onRenderProcessGone={() => setFailed(true)}
        />
      </View>
      {active && !ready ? (
        <View style={styles.loader}>
          <ActivityIndicator size="small" color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  loader: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
