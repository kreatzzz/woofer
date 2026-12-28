import Svg, { Circle, G, Path } from 'react-native-svg';
import { useTone } from './tone';

const EAR =
  'M34.5 26C25 18.5 12.5 23 9.5 38 7 51.5 10.5 67 19.5 68.5 28.5 70 31 58 33 48c1.5-7.5 6-11.5 6-16 0-2.5-2-4.200-4.5-6z';

/** the dog with a speaker for a muzzle, in one ink: `assets/icons/woofer.svg`. */
export function Logo({ size = 44, color }: { size?: number; color?: string }) {
  const tone = useTone();
  const ink = color ?? tone.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 92 92">
      <G transform="translate(46 46) rotate(-10) translate(-50 -53)" fill={ink}>
        <Circle cx={50} cy={63} r={13} fill="none" stroke={ink} strokeWidth={6.4} />
        <Circle cx={50} cy={63} r={5} />
        <Circle cx={42.5} cy={41} r={3.2} />
        <Circle cx={57.5} cy={41} r={3.2} />
        <Path d={EAR} />
        <Path d={EAR} transform="translate(100) scale(-1 1)" />
      </G>
    </Svg>
  );
}
