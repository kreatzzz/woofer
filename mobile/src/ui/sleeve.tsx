import { memo, type ReactNode } from 'react';
import { ScrollView, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useHolds } from '@/playback/store';
import { type Rgb, toned } from '@/theme/color';
import { Art, Light } from './art';
import { Mark } from './mark';
import { Press } from './press';
import { GUTTER, Sounding } from './row';
import { Line, Text } from './text';
import { On, useDark, useThingPalette, useTone } from './tone';

export type SleeveProps = {
  url: string | null;
  seed: string;
  title: string;
  sub: string;
  onPress: () => void;
  onLongPress?: () => void;
  width?: number;
};

const MAT = 8;

/** a playlist: its cover standing in its own light. */
export const Sleeve = memo(function Sleeve({ url, title, sub, onPress, onLongPress, seed, width = 158 }: SleeveProps) {
  const palette = useThingPalette(url, title, 'raised', true);
  const holds = useHolds(seed);
  return (
    <On palette={palette}>
      <Press
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityLabel={`${title}, ${sub}`}
        style={{ width, borderRadius: 24, overflow: 'hidden', padding: MAT, backgroundColor: palette.ground }}
      >
        {url ? <Light url={url} /> : null}
        <Rim radius={24} />
        <Art url={url} seed={title} size={width - MAT * 2} radius={24 - MAT} />
        <Named title={title} sub={sub} holds={holds} style={{ paddingHorizontal: 6, paddingTop: 9, paddingBottom: 4 }} />
      </Press>
    </On>
  );
});

/** an album or a podcast: the cover alone, its name beneath. */
export const Record = memo(function Record({ url, title, sub, onPress, onLongPress, seed, width = 142 }: SleeveProps) {
  const holds = useHolds(seed);
  return (
    <Press onPress={onPress} onLongPress={onLongPress} accessibilityLabel={`${title}, ${sub}`} style={{ width }}>
      <View>
        <Art url={url} seed={title} size={width} radius={18} />
        <Rim radius={18} />
      </View>
      <Named title={title} sub={sub} holds={holds} style={{ paddingHorizontal: 2, paddingTop: 9 }} />
    </Press>
  );
});

function Named({
  title,
  sub,
  holds,
  style,
}: {
  title: string;
  sub: string;
  holds: boolean | null;
  style: StyleProp<ViewStyle>;
}) {
  const tone = useTone();
  return (
    <View style={[{ gap: 1 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Line kind="name" style={{ flexShrink: 1, fontSize: 15 }}>
          {title}
        </Line>
        {holds === null ? null : <Sounding playing={holds} color={tone.accent} />}
      </View>
      <Line kind="small" ink="secondary">
        {sub}
      </Line>
    </View>
  );
}

/** a hair of light along an edge, which keeps a dark cover off a dark page. */
export const Rim = ({ radius }: { radius: number }) => (
  <View
    pointerEvents="none"
    style={[
      StyleSheet.absoluteFill,
      { borderRadius: radius, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: 'rgba(255, 255, 255, 0.12)' },
    ]}
  />
);

/** a place to go back to: a pill in its own colour, with a round picture or
 *  its mark. */
export const Place = memo(function Place({
  url,
  seed,
  title,
  sub,
  field,
  onPress,
  onLongPress,
}: Omit<SleeveProps, 'width'> & { field?: Rgb }) {
  const own = useThingPalette(url, title, 'raised');
  const dark = useDark();
  const palette = field ? toned(field, 'raised', dark) : own;
  const holds = useHolds(seed);
  return (
    <On palette={palette}>
      <Press
        onPress={onPress}
        onLongPress={onLongPress}
        depth={0.985}
        accessibilityLabel={`${title}, ${sub}`}
        style={{
          minHeight: 68,
          marginHorizontal: GUTTER,
          borderRadius: 34,
          paddingLeft: 9,
          paddingRight: 24,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          backgroundColor: palette.ground,
        }}
      >
        {url ? (
          <Art url={url} seed={title} size={50} round />
        ) : (
          <View style={{ width: 50, alignItems: 'center' }}>
            <Mark seed={title} size={32} inks={palette.mark} />
          </View>
        )}
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <Line kind="name">{title}</Line>
          <Line kind="small" ink="secondary">
            {sub}
          </Line>
        </View>
        {holds === null ? null : <Sounding playing={holds} color={palette.accent} />}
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
      style={{ width, height: width * 1.27, borderRadius: 24, backgroundColor: tone.surface, opacity: 1 - i * 0.25 }}
    />
  ));
}

/** the last thing played, or the best match: its name set large in the
 *  record's own light, with the cover standing at the right. */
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
  const palette = useThingPalette(url, title, 'raised', true);
  const window = useWindowDimensions();
  const width = Math.min(window.width, 720) - GUTTER * 2;
  // a small phone gives the name the room it needs to stay in one piece.
  const small = width < 300;
  const cover = Math.min(178, width * (small ? 0.4 : 0.47));
  // the longest word sets how large the name can stand.
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length));
  const fits = (width - cover - 46) / (longest * 0.58 * window.fontScale);
  const size = Math.max(15, Math.min(small ? 21 : 25, fits));
  return (
    <On palette={palette}>
      <Press
        onPress={onPress}
        onLongPress={onLongPress}
        depth={0.985}
        accessibilityLabel={`${eyebrow}: ${title}, ${sub}`}
        style={{
          width,
          marginHorizontal: GUTTER,
          borderRadius: 30,
          overflow: 'hidden',
          padding: 12,
          flexDirection: 'row',
          gap: 14,
          backgroundColor: palette.ground,
        }}
      >
        {url ? <Light url={url} /> : null}
        <Rim radius={30} />
        <View style={{ flex: 1, minHeight: cover, paddingLeft: 8, paddingVertical: 6, justifyContent: 'space-between', gap: 12 }}>
          <View style={{ gap: 3 }}>
            <Text kind="small" ink="secondary">
              {eyebrow}
            </Text>
            <Text kind="title" numberOfLines={3} style={{ fontSize: size, lineHeight: size * 1.17 }}>
              {title}
            </Text>
            <Line kind="meta" ink="secondary">
              {sub}
            </Line>
          </View>
          {control}
        </View>
        <View style={{ alignSelf: 'center' }}>
          <Art url={url} seed={title} size={cover} radius={18} />
          <Rim radius={18} />
        </View>
      </Press>
    </On>
  );
}
