import React, { memo, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { mix } from '../theme/tokens';

/** Vertical two-colour gradient made of thin bands (no extra native module needed). Fine banding is invisible at 48 steps. */
export const Gradient = memo(function Gradient({ from, to, steps = 48, style }: { from: string; to: string; steps?: number; style?: StyleProp<ViewStyle> }) {
  const bands = useMemo(() => Array.from({ length: steps }, (_, i) => mix(from, to, i / (steps - 1))), [from, to, steps]);
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      {bands.map((c, i) => <View key={i} style={{ flex: 1, backgroundColor: c }} />)}
    </View>
  );
});

/** Black fade for legible text over photos (the only "effect" in the app). position="bottom" fades up from the bottom edge. */
export const Scrim = memo(function Scrim({ position = 'bottom', height = 0.6, max = 0.85, steps = 36 }: { position?: 'top' | 'bottom'; height?: number; max?: number; steps?: number }) {
  const alphas = useMemo(() => Array.from({ length: steps }, (_, i) => {
    const t = i / (steps - 1);
    return Math.pow(position === 'bottom' ? t : 1 - t, 1.6) * max;
  }), [steps, max, position]);
  return (
    <View pointerEvents="none" style={[styles.scrim, position === 'bottom' ? { bottom: 0 } : { top: 0 }, { height: `${height * 100}%` }]}>
      {alphas.map((a, i) => <View key={i} style={{ flex: 1, backgroundColor: `rgba(0,0,0,${a.toFixed(3)})` }} />)}
    </View>
  );
});

const styles = StyleSheet.create({ scrim: { position: 'absolute', left: 0, right: 0 } });
