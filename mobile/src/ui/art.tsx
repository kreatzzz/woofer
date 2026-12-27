import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { hash } from '@/theme/color';
import { useTone } from './tone';

/** joins points with curves through their midpoints, so a few of them make a
 *  smooth line. */
export function curving() {
  'worklet';
  let [px, py] = [0, 0];
  return (step: number, x: number, y: number) => {
    const piece = step
      ? `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + y) / 2).toFixed(1)}`
      : `M${x.toFixed(1)} ${y.toFixed(1)}`;
    [px, py] = [x, y];
    return piece;
  };
}

/** the sign-in poster's sine lines, with frequencies of the name's own, so
 *  no two prints match. the same drawing as the desktop's `paint_print`. */
function printed(seed: string, width: number, height: number, spacing: number) {
  const bits = hash(seed);
  const choose = (shift: number, from: number, to: number) =>
    from + ((to - from) * ((bits >>> shift) & 0xff)) / 255;
  const [long, sweep] = [choose(0, 3.6, 6.8), choose(8, 2.4, 4.2)];
  const [short, turn] = [choose(16, 1.8, 4.4), choose(24, 2.6, 4.6)];
  const rows = Math.ceil((height * 1.7) / spacing);
  const steps = Math.round(Math.min(30, Math.max(12, width / 13)));
  let path = '';
  const curve = curving();
  for (let row = 0; row < rows; row++) {
    const t = row / rows;
    // one step past the edge: a curve ends half way to its last point.
    for (let step = 0; step <= steps + 1; step++) {
      const x = step / steps;
      const wave = Math.sin(x * long + t * sweep) * 0.2 + Math.cos(x * short - t * turn) * 0.12;
      const y = (t * 1.7 - 0.35 + wave) * height;
      path += curve(step, x * width, y);
    }
  }
  return path;
}

export const Print = memo(function Print({
  seed,
  width,
  height,
  color,
}: {
  seed: string;
  width: number;
  height: number;
  color?: string;
}) {
  const tone = useTone();
  const spacing = Math.max(3.4, Math.min(width, height) / 26);
  return (
    <Svg width={width} height={height}>
      <Path
        d={printed(seed, width, height, spacing)}
        stroke={color ?? tone.print}
        strokeWidth={Math.max(1.1, spacing * 0.2)}
        fill="none"
      />
    </Svg>
  );
});

/** a cover with soft corners, or a print where there is none. */
export const Art = memo(function Art({
  url,
  seed,
  size,
  round = false,
  radius = Math.min(14, size * 0.18),
  style,
}: {
  url: string | null;
  seed: string;
  size: number;
  /** people are round. */
  round?: boolean;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const tone = useTone();
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: round ? size / 2 : radius,
          overflow: 'hidden',
          backgroundColor: tone.surface,
        },
        style,
      ]}
    >
      {url ? (
        <Image
          source={url}
          recyclingKey={url}
          transition={160}
          contentFit="cover"
          accessible={false}
          style={{ width: size, height: size }}
        />
      ) : (
        <Print seed={seed} width={size} height={size} />
      )}
    </View>
  );
});

// a straight fade shows its own edge, so this one eases in and out.
const EASED = [0, 0.03, 0.12, 0.28, 0.5, 0.72, 0.88, 0.97, 1];

/** a gradient that arrives at `color` without an edge anywhere. */
export function Melt({
  color,
  up = false,
  sideways = false,
  style,
}: {
  /** an `rgb()` colour. */
  color: string;
  up?: boolean;
  sideways?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const at = (alpha: number) => color.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`);
  const colors = EASED.map(at) as [string, string, ...string[]];
  if (up) colors.reverse();
  return (
    <LinearGradient
      pointerEvents="none"
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={sideways ? { x: 1, y: 0 } : { x: 0, y: 1 }}
      style={style}
    />
  );
}

/** artwork that runs to the edges and melts into the ground beneath it. */
export function MeltedArt({
  url,
  seed,
  width,
  height,
  from = 0.42,
}: {
  url: string | null;
  seed: string;
  width: number;
  height: number;
  /** where the melting starts, as a share of the height. */
  from?: number;
}) {
  const tone = useTone();
  return (
    <View style={{ width, height, overflow: 'hidden' }} pointerEvents="none">
      {url ? (
        // drawn a little large, so a border printed on the sleeve never shows.
        <Image
          source={url}
          recyclingKey={url}
          transition={240}
          contentFit="cover"
          contentPosition="top"
          accessible={false}
          style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.05 }] }]}
        />
      ) : (
        <Print seed={seed} width={width} height={height} />
      )}
      <Melt
        color={tone.ground}
        style={{ position: 'absolute', left: 0, right: 0, top: height * from, height: height * (0.93 - from) }}
      />
      {/* the name stands here, so nothing of the picture is left under it. */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: Math.floor(height * 0.93) - 1,
          bottom: -1,
          backgroundColor: tone.ground,
        }}
      />
    </View>
  );
}
