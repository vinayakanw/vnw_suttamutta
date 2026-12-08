import React, { memo } from 'react';
import { View } from 'react-native';
import { flag } from '../theme/tokens';

/** The Karnataka flag as a tiny two-band mark (yellow over red): the product's identity next to the wordmark. */
export const BrandMark = memo(function BrandMark({ width = 20 }: { width?: number }) {
  return (
    <View accessibilityElementsHidden style={{ width, height: Math.round(width * 0.68), borderRadius: 2, overflow: 'hidden' }}>
      <View style={{ flex: 1, backgroundColor: flag.yellow }} />
      <View style={{ flex: 1, backgroundColor: flag.red }} />
    </View>
  );
});
