import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentType, ReactElement, ReactNode } from 'react';
import { type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

// its own types predate this react native's.
const Masked = MaskedView as unknown as ComponentType<{
  maskElement: ReactElement;
  androidRenderingMode: 'hardware';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}>;

export type Stop = readonly [at: number, alpha: number];

export type FadingProps = {
  /** how much of it shows at which share of its height, from the top. */
  stops: readonly Stop[];
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** lets what it holds fade into whatever is really behind it, which a
 *  gradient of one colour cannot do over a picture. */
export function Fading({ stops, style, children }: FadingProps) {
  return (
    <Masked
      style={style}
      androidRenderingMode="hardware"
      maskElement={
        <LinearGradient
          colors={stops.map(([, alpha]) => `rgba(0, 0, 0, ${alpha})`) as [string, string, ...string[]]}
          locations={stops.map(([at]) => at) as [number, number, ...number[]]}
          style={StyleSheet.absoluteFill}
        />
      }
    >
      {children}
    </Masked>
  );
}
