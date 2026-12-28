import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useShade } from '@/library/queries';
import { fieldFor, toned } from '@/theme/color';
import { Fading, type Stop } from './fading';
import { Mark, Strewn } from './mark';
import { useDark, useTone } from './tone';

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

/** a cover with soft corners, or its mark where there is none. */
export const Art = memo(function Art({
  url,
  seed,
  size,
  round = false,
  radius = Math.min(14, size * 0.18),
  style,
}: {
  url: string | null;
  /** its name, which its mark is drawn from where there is no picture. */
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
        <Marked name={seed} size={size} />
      )}
    </View>
  );
});

/** a mark on a ground of its own colour. */
function Marked({ name, size }: { name: string; size: number }) {
  const own = toned(fieldFor(name), 'raised', useDark());
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: own.ground }}>
      <Mark seed={name} size={size * 0.48} inks={own.mark} />
    </View>
  );
}

/** a picture far out of focus and shaded, which lights what stands on it.
 *  white words read on it whatever the picture. */
export const Light = memo(function Light({ url }: { url: string }) {
  const shade = useShade(url);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Blurred url={url} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: shade }]} />
    </View>
  );
});

const Blurred = ({ url }: { url: string }) => (
  <Image
    source={url}
    recyclingKey={url}
    transition={200}
    contentFit="cover"
    blurRadius={24}
    accessible={false}
    // larger than its frame, so the blur has no edge inside it.
    style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.25 }] }]}
  />
);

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

const SHARP: readonly Stop[] = [
  [0.4, 1],
  [0.5, 0.86],
  [0.62, 0.36],
  [0.74, 0],
];

/** artwork that runs to the page's edges. it goes out of focus towards its
 *  foot, and only then gives way to the ground. */
export function DeepArt({
  url,
  small,
  name,
  width,
  height,
}: {
  url: string | null;
  /** a smaller copy of it, which is all a blur needs. */
  small: string | null;
  name: string;
  width: number;
  height: number;
}) {
  const tone = useTone();
  return (
    <View style={{ width, height, overflow: 'hidden' }} pointerEvents="none">
      {url ? (
        <>
          <Blurred url={small ?? url} />
          <Fading stops={SHARP} style={StyleSheet.absoluteFill}>
            <Bled url={url} />
          </Fading>
        </>
      ) : (
        <Strewn seed={name} width={width} height={height} inks={tone.faint} />
      )}
      <Melt
        color={tone.ground}
        style={{ position: 'absolute', left: 0, right: 0, bottom: -1, height: height * 0.42 }}
      />
    </View>
  );
}

/** drawn a little large, so a border printed on the sleeve never shows. */
export const Bled = ({ url }: { url: string }) => (
  <Image
    source={url}
    recyclingKey={url}
    transition={240}
    contentFit="cover"
    contentPosition="top"
    accessible={false}
    style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.05 }] }]}
  />
);
