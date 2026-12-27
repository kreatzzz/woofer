import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { type IconName, ICONS } from './icons';
import { useTone } from './tone';

export type { IconName };

export const Icon = memo(function Icon({
  name,
  size = 22,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const tone = useTone();
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256">
      <Path d={ICONS[name]} fill={color ?? tone.text} />
    </Svg>
  );
});
