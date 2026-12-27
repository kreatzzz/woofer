import Svg, { Path } from 'react-native-svg';
import { useTone } from './tone';

/** five slanted strokes: the desktop's own wordmark. */
const BARS = [0.28, 0.64, 0.9, 0.54, 0.32];

export function Logo({ size = 44, color }: { size?: number; color?: string }) {
  const tone = useTone();
  const path = BARS.map((length, i) => {
    const x = 0.5 + (i - 2) * 0.195;
    const [lean, reach] = [length * 0.095, length * 0.5];
    return `M${x + lean} ${0.5 - reach}L${x - lean} ${0.5 + reach}`;
  }).join('');
  return (
    <Svg width={size} height={size} viewBox="0 0 1 1">
      <Path d={path} stroke={color ?? tone.text} strokeWidth={0.13} />
    </Svg>
  );
}
