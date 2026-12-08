import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export interface HeartBurstHandle { play: () => void }

/** The Instagram-style double-tap heart. Purely visual; the caller decides what a "like" does. */
export const HeartBurst = forwardRef<HeartBurstHandle, { size?: number }>(function HeartBurst({ size = 96 }, ref) {
  const scale = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  useImperativeHandle(ref, () => ({
    play() {
      scale.setValue(0.4); opacity.setValue(1);
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
        Animated.sequence([Animated.delay(380), Animated.timing(opacity, { toValue: 0, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true })]),
      ]).start();
    },
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { opacity, transform: [{ scale }] }]}>
      <Ionicons name="heart" size={size} color="#fff" style={styles.shadow} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  shadow: { textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 12, textShadowOffset: { width: 0, height: 2 } },
});
