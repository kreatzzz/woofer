// every coloured surface comes from here, the same way as on the desktop
// (../../../src/theme.rs): the hue comes from artwork, the lightness from how
// far forward a surface stands, so ink reads the same on every record.

export type Rgb = readonly [number, number, number];

export type Depth =
  /** a page with no colour of its own: a trace of what is playing. */
  | 'quiet'
  /** a playlist, album, artist or podcast page. */
  | 'room'
  /** a sheet over any of them: nearly neutral, so its rows lead. */
  | 'sheet'
  /** what floats and is small: a pill, the ground of a mark. */
  | 'raised';

export type Inks = readonly [string, string, string];

export type Palette = {
  ground: string;
  /** the ground with no opacity, for melting into it. */
  clear: string;
  surface: string;
  pressed: string;
  outline: string;
  text: string;
  secondary: string;
  dim: string;
  accent: string;
  onAccent: string;
  /** a solid step forward from the ground, for menus. */
  overlay: string;
  /** the three inks of a mark that stands on its own, and of one sunk into
   *  the page. */
  mark: Inks;
  faint: Inks;
};

export const SIGNATURE: Rgb = [0x54, 0xe5, 0x96];
export const POSTER_INK = '#071d14';
export const DANGER = '#ff8f80';

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function toOklch([red, green, blue]: Rgb) {
  const [r, g, b] = [linear(red / 255), linear(green / 255), linear(blue / 255)];
  const long = Math.cbrt(0.41222146 * r + 0.53633255 * g + 0.051445995 * b);
  const medium = Math.cbrt(0.2119035 * r + 0.6806995 * g + 0.10739696 * b);
  const short = Math.cbrt(0.08830246 * r + 0.28171885 * g + 0.6299787 * b);
  const a = 1.9779985 * long - 2.4285922 * medium + 0.4505937 * short;
  const bb = 0.025904037 * long + 0.78277177 * medium - 0.80867577 * short;
  return { chroma: Math.hypot(a, bb), hue: Math.atan2(bb, a) };
}

/** a colour from oklch, giving up chroma until it fits the screen. */
export function oklch(l: number, chroma: number, hue: number): Rgb {
  for (let c = chroma; ; c *= 0.94) {
    const [a, b] = [c * Math.cos(hue), c * Math.sin(hue)];
    const long = (l + 0.39633778 * a + 0.21580376 * b) ** 3;
    const medium = (l - 0.105561346 * a - 0.06385417 * b) ** 3;
    const short = (l - 0.08948418 * a - 1.2914855 * b) ** 3;
    const rgb = [
      4.0767417 * long - 3.3077116 * medium + 0.23096994 * short,
      -1.268438 * long + 2.6097574 * medium - 0.3413194 * short,
      -0.0041960863 * long - 0.7034186 * medium + 1.7076147 * short,
    ];
    if (c < 0.004 || rgb.every((v) => v >= -0.001 && v <= 1.001)) {
      const [r, g, bl] = rgb.map((v) => Math.round(gamma(Math.min(1, Math.max(0, v))) * 255));
      return [r!, g!, bl!];
    }
  }
}

/** deep yellow reads as olive, so yellows lean to amber as they darken. */
function deepened(hue: number) {
  const degrees = ((hue * 180) / Math.PI + 360) % 360;
  const leaned =
    degrees >= 60 && degrees < 110
      ? 60 + (degrees - 60) * 0.3
      : degrees >= 110 && degrees < 135
        ? 75 + (degrees - 110) * 2.4
        : degrees;
  return (leaned * Math.PI) / 180;
}

export const css = ([r, g, b]: Rgb, alpha = 1) =>
  alpha === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;

const mix = (a: Rgb, b: Rgb, share: number) =>
  a.map((v, i) => Math.round(v + (b[i]! - v) * share)) as unknown as Rgb;

const GROUNDS = {
  dark: { quiet: [0.185, 0.018], room: [0.255, 0.044], sheet: [0.245, 0.024], raised: [0.32, 0.05] },
  light: { quiet: [0.985, 0.006], room: [0.95, 0.026], sheet: [0.975, 0.01], raised: [0.93, 0.036] },
} as const;

const made = new Map<string, Palette>();

export function toned(source: Rgb, depth: Depth, dark: boolean): Palette {
  const key = `${source.join()}${depth}${dark}`;
  const known = made.get(key);
  if (known) return known;

  const { chroma, hue } = toOklch(source);
  const vivid = Math.min(1, chroma / 0.07);
  const tone = (l: number, c: number) => oklch(l, c * vivid, l < 0.6 ? deepened(hue) : hue);
  const [l, c] = GROUNDS[dark ? 'dark' : 'light'][depth];
  const veil = dark ? tone(0.88, 0.09) : tone(0.32, 0.1);
  // the quiet pages keep nearly neutral ink; rooms tint theirs.
  const ink = depth === 'quiet' ? 0.3 : 1;
  const ground = tone(l, c);
  const accent = dark ? tone(0.86, 0.105) : tone(0.45, 0.12);
  const text = dark ? tone(0.975, 0.014) : tone(0.24, 0.05);
  const palette: Palette = {
    ground: css(ground),
    clear: css(ground, 0),
    surface: css(veil, dark ? 0.075 : 0.06),
    pressed: css(veil, dark ? 0.16 : 0.12),
    outline: css(veil, 0.14),
    text: css(text),
    secondary: css(dark ? tone(0.835, 0.055 * ink) : tone(0.42, 0.06 * ink)),
    dim: css(dark ? tone(0.785, 0.055 * ink) : tone(0.485, 0.055 * ink)),
    accent: css(accent),
    onAccent: css(dark ? tone(0.25, 0.07) : tone(0.985, 0.01)),
    overlay: css(dark ? tone(l + 0.075, c * 1.02) : tone(0.99, 0.008)),
    mark: [css(accent), css(mix(accent, ground, 0.38)), css(mix(accent, text, 0.5))],
    faint: [css(mix(accent, ground, 0.82)), css(mix(accent, ground, 0.87)), css(mix(accent, ground, 0.91))],
  };
  made.set(key, palette);
  return palette;
}

export function hash(seed: string) {
  let value = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(seed)) {
    value = Math.imul(value ^ byte, 0x01000193) >>> 0;
  }
  return value;
}

/** what a collection is set in before, or without, its artwork's own colour. */
const FIELDS: readonly Rgb[] = [
  [0x1f, 0x5f, 0xbf],
  [0x7a, 0x2f, 0xa8],
  [0xb8, 0x44, 0x1f],
  [0x1f, 0x8a, 0x5c],
  [0x1d, 0x80, 0x9a],
  [0xb0, 0x7c, 0x1a],
  [0xa8, 0x2f, 0x55],
  [0x4a, 0x5a, 0x98],
];

export const fieldFor = (seed: string): Rgb => FIELDS[hash(seed) % FIELDS.length]!;
