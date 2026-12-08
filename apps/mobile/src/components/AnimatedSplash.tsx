import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { useSettings } from '../state/settings';
import { dateline } from '../lib/dates';

/** `speed` scales every duration (tests use a faster clock); `enabled=false` skips the splash entirely. */
export const splashConfig = { enabled: true, speed: 1 };

const WORD = 'Suttamutta'.split('');

/**
 * Launch animation: the Karnataka flag drifts like cloth behind Kannada editorial lines, the wordmark reveals letter by
 * letter over a warm newsprint backdrop, a rule draws under it, then the whole screen fades into the app.
 */
export function AnimatedSplash({ onDone }: { onDone: () => void }) {
  const { language } = useSettings();
  const k = splashConfig.speed;
  const emblem = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const rule = useRef(new Animated.Value(0)).current;
  const sub = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  const letters = useRef(WORD.map(() => new Animated.Value(0))).current;
  const finished = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const finish = () => { if (!finished.current && !cancelled) { finished.current = true; onDone(); } };
    AccessibilityInfo.isReduceMotionEnabled?.().then((reduce: boolean) => {
      if (cancelled) return;
      if (reduce) { setTimeout(finish, 500 * k); return; } // respect the OS "reduce motion" setting
      Animated.sequence([
        Animated.parallel([
          Animated.timing(drift, { toValue: 1, duration: 2300 * k, easing: Easing.linear, useNativeDriver: true }),
          Animated.spring(emblem, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }),
          ...letters.map((v, i) =>
            Animated.sequence([
              Animated.delay((420 + i * 65) * k),
              Animated.timing(v, { toValue: 1, duration: 320 * k, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            ])
          ),
          Animated.sequence([Animated.delay(1150 * k), Animated.timing(rule, { toValue: 1, duration: 500 * k, easing: Easing.out(Easing.cubic), useNativeDriver: true })]),
          Animated.sequence([Animated.delay(1350 * k), Animated.timing(sub, { toValue: 1, duration: 400 * k, useNativeDriver: true })]),
        ]),
        Animated.delay(950 * k),
        Animated.timing(out, { toValue: 0, duration: 380 * k, useNativeDriver: true }),
      ]).start(() => finish());
    }).catch(finish);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: out }]} pointerEvents="auto" accessibilityLabel="Suttamutta">
      <Image source={require('../../assets/images/newsprint-wall.jpg')} style={styles.backdrop} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View style={[StyleSheet.absoluteFill, styles.scrim]} />
      <Animated.View style={[styles.emblem, { opacity: emblem, transform: [{ scale: emblem.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) }] }]}>
        <Animated.Image
          source={require('../../assets/images/karnataka-flag.jpg')}
          style={[styles.flag, { transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-22, 22] }) }, { scale: 1.24 }] }]}
          resizeMode="cover"
        />
        <View style={styles.flagTop}>
          <Text style={styles.flagLead}>ಸಿರಿಗನ್ನಡಂ ಗೆಲ್ಗೆ</Text>
        </View>
        <View style={styles.flagBottom}>
          <Text style={styles.flagQuote}>ಸತ್ಯದ ಬೆಳಕು · ಕರುನಾಡಿನ ಶಕ್ತಿ</Text>
          <Text style={styles.flagSub}>ನಿಮ್ಮೂರ ಧ್ವನಿ, ಹೊಸ ಭರವಸೆ</Text>
        </View>
      </Animated.View>
      <View style={styles.word}>
        {WORD.map((ch, i) => (
          <Animated.Text key={i} style={[styles.letter, { opacity: letters[i], transform: [{ translateY: letters[i].interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{ch}</Animated.Text>
        ))}
      </View>
      <Animated.View style={[styles.rule, { transform: [{ scaleX: rule }] }]} />
      <Animated.Text style={[styles.sub, { opacity: sub }]}>ಸುತ್ತಮುತ್ತ</Animated.Text>
      <Animated.Text style={[styles.date, { opacity: sub }]}>{dateline(language)}</Animated.Text>
    </Animated.View>
  );
}

const SHADOW = { textShadowColor: 'rgba(0,0,0,0.72)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } } as const;

const styles = StyleSheet.create({
  root: { backgroundColor: '#120E0A', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  backdrop: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  scrim: { backgroundColor: 'rgba(26, 17, 8, 0.46)' },
  emblem: { width: '86%', maxWidth: 330, height: 176, borderRadius: 6, overflow: 'hidden' },
  flag: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  flagTop: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  flagBottom: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  flagLead: { color: '#7A0000', fontSize: 22, fontWeight: '900', textAlign: 'center', textShadowColor: 'rgba(255,255,255,0.45)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  flagQuote: { color: '#fff', fontSize: 14.5, fontWeight: '800', textAlign: 'center', ...SHADOW },
  flagSub: { color: 'rgba(255,255,255,0.95)', fontSize: 12.5, fontWeight: '700', textAlign: 'center', marginTop: 4, ...SHADOW },
  word: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginTop: 26 },
  letter: { color: '#fff', fontSize: 38, fontWeight: '900', fontFamily: 'Georgia', letterSpacing: 0.8, ...SHADOW },
  rule: { width: 120, height: 2.5, backgroundColor: '#FFD426', marginTop: 12 },
  sub: { color: '#fff', fontSize: 17, fontWeight: '700', marginTop: 12, ...SHADOW },
  date: { color: 'rgba(255,255,255,0.88)', fontSize: 12, fontWeight: '600', marginTop: 6, ...SHADOW },
});
