import { View, type ViewStyle } from 'react-native';
import type { FadingProps } from './fading';

/** the browser masks by itself. */
export function Fading({ stops, style, children }: FadingProps) {
  const maskImage = `linear-gradient(${stops.map(([at, alpha]) => `rgba(0,0,0,${alpha}) ${at * 100}%`).join()})`;
  return <View style={[style, { maskImage } as ViewStyle]}>{children}</View>;
}
