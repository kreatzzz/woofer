import { createContext, type ReactNode, use, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useAccent } from '@/library/queries';
import { usePlayer } from '@/playback/store';
import { useSettings } from '@/settings';
import { type Depth, fieldFor, type Palette, type Rgb, SIGNATURE, toned } from '@/theme/color';

const Tone = createContext<Palette>(toned(SIGNATURE, 'quiet', true));

/** the colours of whatever surface this stands on. */
export const useTone = () => use(Tone);

export function useDark() {
  const theme = useSettings((s) => s.theme);
  const system = useColorScheme();
  return theme === 'system' ? system !== 'light' : theme === 'dark';
}

export function On({ palette, children }: { palette: Palette; children: ReactNode }) {
  return <Tone value={palette}>{children}</Tone>;
}

/** the playing record's own colour, green while nothing plays. */
export function usePlayingPalette(depth: Depth, dark?: boolean) {
  const now = usePlayer((s) => s.now);
  const system = useDark();
  const accent = useAccent(now?.artSmall ?? now?.art);
  const source = accent ?? (now ? fieldFor(now.uri) : SIGNATURE);
  return useMemo(() => toned(source, depth, dark ?? system), [source, depth, dark, system]);
}

/** the colour of a thing: its artwork's, or one picked by its name. */
export function useThingPalette(art: string | null, seed: string, depth: Depth, always?: boolean) {
  const system = useDark();
  const dark = always ?? system;
  const accent = useAccent(art);
  const source = accent ?? fieldFor(seed);
  return useMemo(() => toned(source, depth, dark), [source, depth, dark]);
}
