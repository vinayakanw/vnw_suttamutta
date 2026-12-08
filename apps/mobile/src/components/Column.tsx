import React, { type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

/** Centres content in a readable column on wide screens (tablets, web) and fills the screen on phones. */
export function Column({ children, max = 680, style }: { children: ReactNode; max?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flex: 1, width: '100%', maxWidth: max, alignSelf: 'center' }, style]}>{children}</View>;
}
