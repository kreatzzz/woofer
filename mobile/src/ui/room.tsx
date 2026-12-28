import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import type { ReactElement, ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { play, toggle, useHolds, usePlayer } from '@/playback/store';
import { Art, DeepArt, Melt } from './art';
import { PlayPill } from './button';
import { Ground, leave, useDockSpace } from './page';
import { IconButton } from './press';
import { GUTTER } from './row';
import { Line, Text } from './text';
import { On, useThingPalette, useTone } from './tone';
import type { Palette } from '@/theme/color';

// animated so scrolling never wakes react; it takes the same props.
const List = Animated.createAnimatedComponent(FlashList) as unknown as typeof FlashList;

/** a page in its artwork's colour: the picture goes out of focus into the
 *  ground, the name stands at its foot, and the list goes on from there. */
export function Room<T>({
  art,
  accentFrom = art,
  seed,
  palette: given,
  round = false,
  title,
  details,
  actions,
  rows,
  renderRow,
  keyOf,
  more,
  beneath,
  foot,
  empty,
}: {
  art: string | null;
  /** a smaller copy of the picture, which is enough to take a colour from. */
  accentFrom?: string | null;
  seed: string;
  palette?: Palette;
  round?: boolean;
  title: string;
  details?: ReactNode;
  actions?: ReactNode;
  rows: T[];
  renderRow: ListRenderItem<T>;
  keyOf: (row: T, index: number) => string;
  /** reads the next page of the list. */
  more?: () => void;
  /** what stands between the head and the list. */
  beneath?: ReactNode;
  foot?: ReactElement | null;
  empty?: ReactElement | null;
}) {
  const own = useThingPalette(accentFrom, title || seed, 'room');
  const palette = given ?? own;
  const space = useDockSpace();
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrolled.set(event.contentOffset.y);
  });
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const reach = Math.min(width, height * 0.5) + (round ? 0 : top * 0.4);

  return (
    <Ground palette={palette} picture={!round}>
      <List
        data={rows}
        renderItem={renderRow}
        keyExtractor={keyOf}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        onEndReached={more}
        onEndReachedThreshold={1.5}
        contentContainerStyle={{ paddingBottom: space + 8 }}
        ListHeaderComponent={
          <On palette={palette}>
            <Head
              art={art}
              small={accentFrom}
              seed={seed}
              round={round}
              title={title}
              width={width}
              reach={reach}
              scrolled={scrolled}
              details={details}
              actions={actions}
            />
            {beneath}
          </On>
        }
        ListFooterComponent={foot}
        ListEmptyComponent={empty}
      />
      <Bar title={title} from={(round ? top + 56 + portrait(reach) : reach - 74) - top - 44} scrolled={scrolled} />
    </Ground>
  );
}

const portrait = (reach: number) => Math.min(188, reach * 0.6);

function Head({
  art,
  small,
  seed,
  round,
  title,
  width,
  reach,
  scrolled,
  details,
  actions,
}: {
  art: string | null;
  small: string | null;
  seed: string;
  round: boolean;
  title: string;
  width: number;
  reach: number;
  scrolled: SharedValue<number>;
  details?: ReactNode;
  actions?: ReactNode;
}) {
  const { top } = useSafeAreaInsets();
  // pulled down, the picture grows from its foot instead of leaving a gap.
  const stretch = useAnimatedStyle(() => ({
    transform: [
      { translateY: Math.min(0, scrolled.get()) / 2 },
      { scale: 1 + Math.max(0, -scrolled.get()) / reach },
    ],
  }));
  return (
    <View>
      {round ? (
        <View style={{ paddingTop: top + 34, paddingBottom: 22, alignItems: 'center' }}>
          <Art url={art} seed={title} size={portrait(reach)} round />
        </View>
      ) : (
        <Animated.View style={stretch}>
          <DeepArt url={art} small={small} name={title || seed} width={width} height={reach} />
        </Animated.View>
      )}
      <View style={{ paddingHorizontal: GUTTER, marginTop: round ? 0 : -74, gap: 6, paddingBottom: 14 }}>
        <Text
          kind="display"
          accessibilityRole="header"
          numberOfLines={3}
          style={round ? { textAlign: 'center' } : undefined}
        >
          {title}
        </Text>
        {details}
        {actions ? (
          <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>{actions}</View>
        ) : null}
      </View>
    </View>
  );
}

/** back, always at hand. the large name slides away beneath the bar, and once
 *  it has, a small one takes its place. `from` is where the two meet. */
function Bar({ title, from, scrolled }: { title: string; from: number; scrolled: SharedValue<number> }) {
  const tone = useTone();
  const { top } = useSafeAreaInsets();
  const veil = useAnimatedStyle(() => ({
    opacity: interpolate(scrolled.get(), [from - 70, from - 24], [0, 1], Extrapolation.CLAMP),
  }));
  const chip = useAnimatedStyle(() => ({
    opacity: interpolate(scrolled.get(), [from - 70, from - 24], [1, 0], Extrapolation.CLAMP),
  }));
  const shown = useAnimatedStyle(() => ({
    opacity: interpolate(scrolled.get(), [from + 14, from + 44], [0, 1], Extrapolation.CLAMP),
  }));
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
      {/* the clock has to stay readable on any record, wherever it is scrolled. */}
      <Melt
        color={tone.ground}
        up
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top + 52 }}
      />
      {/* faded as one piece, or its two parts would show a seam. */}
      <Animated.View
        needsOffscreenAlphaCompositing
        pointerEvents="none"
        style={[{ position: 'absolute', inset: 0, bottom: -22 }, veil]}
      >
        <View style={{ height: top + 44, backgroundColor: tone.ground }} />
        <Melt color={tone.ground} up style={{ height: 30, marginTop: -1 }} />
      </Animated.View>
      <View
        pointerEvents="box-none"
        style={{ paddingTop: top + 4, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}
      >
        <View>
          <Animated.View
            pointerEvents="none"
            style={[
              { position: 'absolute', inset: 2, borderRadius: 22, backgroundColor: tone.overlay },
              chip,
            ]}
          />
          <IconButton icon="arrow-left" label="Back" onPress={leave} />
        </View>
        <Animated.View pointerEvents="none" style={[{ flex: 1, paddingRight: 50 }, shown]}>
          <Line kind="name" style={{ textAlign: 'center' }}>
            {title}
          </Line>
        </Animated.View>
      </View>
    </View>
  );
}

/** play and shuffle for a list: playing it, or pausing it if it plays. */
export function PlayActions({
  uri,
  uris,
  children,
}: {
  uri: string;
  /** the songs themselves, for lists Spotify has no address for. */
  uris?: string[];
  children?: ReactNode;
}) {
  const holds = useHolds(uri);
  const loading = usePlayer((s) => s.context === uri && !!s.now?.loading);
  const empty = uris?.length === 0;
  const from = uris ? { uris, as: uri } : { context: uri };
  return (
    <>
      <PlayPill
        playing={holds === true}
        loading={loading}
        onPress={() => {
          if (holds !== null) toggle();
          else if (!empty) play(from);
        }}
      />
      <IconButton
        icon="shuffle"
        label="Shuffle"
        box={50}
        filled
        disabled={empty}
        onPress={() => play({ ...from, shuffle: true })}
      />
      <View style={{ flex: 1 }} />
      {children}
    </>
  );
}

export const Foot = ({ children }: { children: ReactNode }) => (
  <View style={{ paddingHorizontal: GUTTER, paddingTop: 22, gap: 3 }}>{children}</View>
);
