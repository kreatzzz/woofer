import { memo, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useHolds } from '@/playback/store';
import { Art, Melt, MeltedArt } from './art';
import { Press } from './press';
import { GUTTER, Sounding } from './row';
import { Line, Text } from './text';
import { On, useThingPalette, useTone } from './tone';

export type SleeveProps = {
  url: string | null;
  seed: string;
  title: string;
  sub: string;
  onPress: () => void;
  onLongPress?: () => void;
  width?: number;
};

/** artwork over its own colour, with the name standing in it. */
export const Sleeve = memo(function Sleeve({
  url,
  seed,
  title,
  sub,
  onPress,
  onLongPress,
  width = 158,
}: SleeveProps) {
  const palette = useThingPalette(url, seed, 'raised');
  const holds = useHolds(seed);
  return (
    <On palette={palette}>
      <Press
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityLabel={`${title}, ${sub}`}
        style={{
          width,
          height: width * 1.3,
          borderRadius: 22,
          overflow: 'hidden',
          backgroundColor: palette.ground,
        }}
      >
        <MeltedArt url={url} seed={seed} width={width} height={width * 1.04} from={0.55} />
        <View style={{ position: 'absolute', left: 14, right: 14, bottom: 13, gap: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Line kind="name" style={{ flexShrink: 1 }}>
              {title}
            </Line>
            {holds === null ? null : <Sounding playing={holds} color={palette.accent} />}
          </View>
          <Line kind="small" ink="secondary">
            {sub}
          </Line>
        </View>
      </Press>
    </On>
  );
});

/** a person: round, with the name beneath. */
export const Person = memo(function Person({ url, seed, title, onPress, width = 104 }: SleeveProps) {
  return (
    <Press onPress={onPress} accessibilityLabel={title} style={{ width, alignItems: 'center', gap: 9 }}>
      <Art url={url} seed={seed} size={width} round />
      <Text kind="small" numberOfLines={2} style={{ textAlign: 'center', fontSize: 13.5, lineHeight: 17 }}>
        {title}
      </Text>
    </Press>
  );
});

/** a titled row of things that scrolls sideways past the page's edges. */
export function Shelf({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={{ marginTop: 30, gap: 13 }}>
      <SectionTitle title={title} action={action} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View
      style={{
        paddingHorizontal: GUTTER,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <Text kind="section" accessibilityRole="header">
        {title}
      </Text>
      {action}
    </View>
  );
}

/** what a shelf shows before its records arrive: the same shapes, empty. */
export function EmptySleeves({ count = 3, width = 158 }: { count?: number; width?: number }) {
  const tone = useTone();
  return Array.from({ length: count }, (_, i) => (
    <View
      key={i}
      style={{ width, height: width * 1.3, borderRadius: 22, backgroundColor: tone.surface, opacity: 1 - i * 0.25 }}
    />
  ));
}

/** a sleeve on its side, as wide as the page. */
export function Feature({
  url,
  seed,
  eyebrow,
  title,
  sub,
  onPress,
  onLongPress,
  control,
}: Omit<SleeveProps, 'width'> & { eyebrow: string; control: ReactNode }) {
  const palette = useThingPalette(url, seed, 'raised');
  const window = useWindowDimensions();
  const width = Math.min(window.width, 720) - GUTTER * 2;
  const height = Math.max(196, Math.min(236, width * 0.58));
  return (
    <On palette={palette}>
      <Press
        onPress={onPress}
        onLongPress={onLongPress}
        depth={0.985}
        accessibilityLabel={`${eyebrow}: ${title}, ${sub}`}
        style={{
          width,
          minHeight: height,
          marginHorizontal: GUTTER,
          borderRadius: 26,
          overflow: 'hidden',
          backgroundColor: palette.ground,
        }}
      >
        <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0 }}>
          <Turned url={url} seed={seed} size={height} />
        </View>
        <View style={{ padding: 20, paddingRight: height * 0.55, minHeight: height, justifyContent: 'space-between' }}>
          {/* larger text wraps here rather than reach the picture. */}
          <Text kind="meta" ink="secondary" style={{ marginRight: height * 0.15 }}>
            {eyebrow}
          </Text>
          <View style={{ gap: 14 }}>
            <View style={{ gap: 3 }}>
              <Text kind="title" numberOfLines={2}>
                {title}
              </Text>
              <Line kind="meta" ink="secondary">
                {sub}
              </Line>
            </View>
            {control}
          </View>
        </View>
      </Press>
    </On>
  );
}

/** a cover that melts towards the words on its left. */
function Turned({ url, seed, size }: { url: string | null; seed: string; size: number }) {
  const tone = useTone();
  return (
    <View style={{ width: size, height: '100%', overflow: 'hidden' }} pointerEvents="none">
      <View style={{ transform: [{ scale: 1.05 }] }}>
        <Art url={url} seed={seed} size={size} radius={0} />
      </View>
      <Melt
        color={tone.ground}
        sideways
        up
        style={{ position: 'absolute', top: 0, bottom: 0, left: -1, width: '85%' }}
      />
    </View>
  );
}
