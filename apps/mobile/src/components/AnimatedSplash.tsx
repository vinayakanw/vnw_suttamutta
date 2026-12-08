import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { useSettings } from '../state/settings';
import { dateline } from '../lib/dates';

/** `speed` scales every duration (tests use a faster clock); `enabled=false` skips the splash entirely. */
export const splashConfig = { enabled: true, speed: 1 };

const WORD = 'Suttamutta'.split('');

/**
 * Launch animation: the Karnataka flag drifts like cloth behind the "S" emblem, the wordmark reveals letter by letter over a dark
 * newsprint backdrop, a rule draws under it, then the whole screen fades into the app.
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
          Animated.sequence([Animated.delay(450 * k), Animated.stagger(55 * k, letters.map((v) => Animated.timing(v, { toValue: 1, duration: 340 * k, easing: Easing.out(Easing.cubic), useNativeDriver: true })))]),
          Animated.sequence([Animated.delay(800 * k), Animated.timing(rule, { toValue: 1, duration: 550 * k, easing: Easing.out(Easing.cubic), useNativeDriver: true })]),
          Animated.sequence([Animated.delay(1100 * k), Animated.timing(sub, { toValue: 1, duration: 400 * k, useNativeDriver: true })]),
        ]),
        Animated.delay(450 * k),
        Animated.timing(out, { toValue: 0, duration: 380 * k, useNativeDriver: true }),
      ]).start(() => finish());
    }).catch(finish);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: out }]} pointerEvents="auto" accessibilityLabel="Suttamutta">
      <Image source={require('../../assets/images/newsprint-wall.jpg')} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,8,8,0.78)' }]} />
      <Animated.View style={[styles.emblem, { opacity: emblem, transform: [{ scale: emblem.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) }] }]}>
        <Animated.Image
          source={require('../../assets/images/karnataka-flag.jpg')}
          style={[styles.flag, { transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-22, 22] }) }, { scale: 1.18 }] }]}
          resizeMode="cover"
        />
        <Text style={styles.s}>S</Text>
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

const styles = StyleSheet.create({
  root: { backgroundColor: '#0B0B0B', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  emblem: { width: 124, height: 124, borderRadius: 4, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  flag: { ...StyleSheet.absoluteFill, width: undefined as any, height: undefined as any },
  s: { color: '#fff', fontSize: 78, fontWeight: '900', fontFamily: 'Georgia', textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } },
  word: { flexDirection: 'row', marginTop: 26 },
  letter: { color: '#fff', fontSize: 36, fontWeight: '900', letterSpacing: -0.5 },
  rule: { width: 120, height: 2, backgroundColor: 'rgba(255,255,255,0.8)', marginTop: 12 },
  sub: { color: 'rgba(255,255,255,0.9)', fontSize: 17, fontWeight: '700', marginTop: 12 },
  date: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '600', marginTop: 6 },
});
