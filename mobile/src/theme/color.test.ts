import { expect, test } from 'bun:test';
import { type Depth, toned } from './color';

function luminance(color: string) {
  const [r, g, b] = color.match(/[\d.]+/g)!.map((v) => {
    const share = Number(v) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(one: string, other: string) {
  const [low, high] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (high! + 0.05) / (low! + 0.05);
}

test('ink reads on every record, light and dark', () => {
  for (const dark of [true, false]) {
    for (const depth of ['quiet', 'room', 'sheet', 'raised'] as Depth[]) {
      for (let step = 0; step < 24; step++) {
        const at = (shift: number) =>
          Math.round(127.5 + 127.5 * Math.cos((step / 24) * 2 * Math.PI + shift));
        const palette = toned([at(0), at(2.1), at(4.2)], depth, dark);
        for (const ink of ['text', 'secondary', 'dim', 'accent'] as const) {
          expect(contrast(palette[ink], palette.ground)).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(palette.onAccent, palette.accent)).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});

test('a grey cover gives a grey page', () => {
  const [r, g, b] = toned([128, 128, 128], 'room', true).ground.match(/\d+/g)!.map(Number);
  expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!)).toBeLessThan(4);
});
