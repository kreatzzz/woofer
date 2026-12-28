import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { hash, type Inks } from '@/theme/color';

export const LIKED = 'Liked Songs';

// four simple shapes in a square, chosen by a name: the desktop's
// `paint_mark`, so a thing without a picture looks the same on both.
const PIECES = ['out', 'in', 'disc', 'out', 'in', 'tile', 'out', 'dot'] as const;
const INKS = [0, 1, 0, 2] as const;

const disc = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** a quarter of a disc about `(x, y)`, reaching `dx` and `dy` from it. */
const quarter = (x: number, y: number, dx: number, dy: number) =>
  `M${x} ${y}h${dx}A50 50 0 0 ${dx * dy > 0 ? 1 : 0} ${x} ${y + dy}Z`;

/** the paths of a mark in a square of 100, with the ink each is drawn in. */
function shapes(seed: string): [path: string, ink: 0 | 1 | 2][] {
  if (seed === LIKED) return [[`M50 12.6L7.6 55 50 97.4 92.4 55Z${disc(28.8, 33.8, 30)}${disc(71.2, 33.8, 30)}`, 0]];
  const bits = hash(seed);
  // clockwise from the top left.
  return [0, 1, 2, 3].map((corner) => {
    const [right, low] = [corner === 1 || corner === 2, corner >= 2];
    const [x, y] = [right ? 50 : 0, low ? 50 : 0];
    const [toX, toY] = [right ? 50 : -50, low ? 50 : -50];
    const piece = PIECES[(bits >>> (corner * 5)) & 7]!;
    const path = {
      out: () => quarter(50, 50, toX, toY),
      in: () => quarter(right ? 100 : 0, low ? 100 : 0, -toX, -toY),
      disc: () => disc(x + 25, y + 25, 25),
      dot: () => disc(x + 25, y + 25, 11.5),
      tile: () => `M${x + 14} ${y}h22a14 14 0 0 1 14 14v22a14 14 0 0 1 -14 14h-22a14 14 0 0 1 -14 -14v-22a14 14 0 0 1 14 -14Z`,
    }[piece]();
    return [path, INKS[(corner + (bits >>> 21)) & 3]!];
  });
}

/** what stands in for a picture where there is none. */
export const Mark = memo(function Mark({ seed, size, inks }: { seed: string; size: number; inks: Inks }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {shapes(seed).map(([path, ink], i) => (
        <Path key={i} d={path} fill={inks[ink]} />
      ))}
    </Svg>
  );
});

// large ones run off the edges, smaller ones stand further in.
const PLACES = [
  [0.04, 0.1, 0.27],
  [0.52, 0.03, 0.15],
  [0.93, 0.15, 0.3],
  [0.24, 0.4, 0.15],
  [0.72, 0.42, 0.2],
  [0.03, 0.72, 0.2],
  [0.46, 0.78, 0.25],
  [0.95, 0.8, 0.21],
] as const;

/** a mark strewn over a page of its own. */
export const Strewn = memo(function Strewn({
  seed,
  width,
  height,
  inks,
}: {
  seed: string;
  width: number;
  height: number;
  inks: Inks;
}) {
  const unit = Math.min(width, height);
  return (
    <Svg width={width} height={height}>
      {PLACES.map(([x, y, size], place) =>
        shapes(seed).map(([path, ink], i) => (
          <Path
            key={`${place}-${i}`}
            d={path}
            fill={inks[ink]}
            transform={`translate(${(x * width - (size * unit) / 2).toFixed(1)} ${(y * height - (size * unit) / 2).toFixed(1)}) scale(${((size * unit) / 100).toFixed(4)})`}
          />
        )),
      )}
    </Svg>
  );
});
