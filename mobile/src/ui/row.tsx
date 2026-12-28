import { memo, type ReactNode, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import type { Playable, Track } from '@/engine/types';
import { artOf, byline, clock } from '@/lib/words';
import { useHolds } from '@/playback/store';
import { Art } from './art';
import { Icon } from './icon';
import { IconButton, Press } from './press';
import { Line, TABULAR, Text } from './text';
import { useTone } from './tone';

export const GUTTER = 20;

/** three bars that move while a song sounds, and rest when it doesn't. */
// three heights at rest, or a paused song would look like a menu of dots.
const BARS = [
  { ms: 520, rest: 0.5 },
  { ms: 760, rest: 0.95 },
  { ms: 610, rest: 0.68 },
];

export function Sounding({ playing, color }: { playing: boolean; color: string }) {
  return (
    <View style={{ width: 16, height: 14, flexDirection: 'row', gap: 2.5, alignItems: 'center' }}>
      {BARS.map(({ ms, rest }) => (
        <SoundingBar key={ms} ms={ms} rest={rest} playing={playing} color={color} />
      ))}
    </View>
  );
}

function SoundingBar({ ms, rest, playing, color }: { ms: number; rest: number; playing: boolean; color: string }) {
  const still = useReducedMotion();
  const reach = useSharedValue(rest);
  useEffect(() => {
    if (playing && !still) {
      reach.set(0.3);
      reach.set(withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }), -1, true));
    } else reach.set(withTiming(rest, { duration: 160 }));
    return () => cancelAnimation(reach);
  }, [playing, still, ms, rest, reach]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: reach.get() }] }));
  return <Animated.View style={[{ width: 3.6, height: 14, borderRadius: 2, backgroundColor: color }, style]} />;
}

function Explicit() {
  const tone = useTone();
  return (
    <View
      accessibilityLabel="Explicit"
      style={{ width: 15, height: 15, borderRadius: 4, alignItems: 'center', backgroundColor: tone.pressed }}
    >
      <Text kind="small" ink="secondary" allowFontScaling={false} style={{ fontSize: 10, lineHeight: 15 }}>
        E
      </Text>
    </View>
  );
}

/** one song. the cover leads, unless every cover would be the same. */
export const SongRow = memo(function SongRow({
  item,
  number,
  onPress,
  onMenu,
  sub,
}: {
  item: Playable | Track;
  /** shown in place of the cover, on an album. */
  number?: number;
  onPress: () => void;
  onMenu?: () => void;
  sub?: string;
}) {
  const tone = useTone();
  const holds = useHolds(item.uri);
  const current = holds !== null;
  const gone = 'is_playable' in item && item.is_playable === false;
  return (
    <Press
      onPress={onPress}
      onLongPress={onMenu}
      disabled={gone}
      depth={0.985}
      accessibilityLabel={`${item.name}, ${sub ?? byline(item)}`}
      accessibilityState={{ selected: current, disabled: gone }}
      style={{
        minHeight: 62,
        paddingLeft: GUTTER,
        paddingRight: onMenu ? 8 : GUTTER,
        paddingVertical: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
      }}
    >
      {number === undefined ? (
        <View>
          <Art url={artOf(item, 120)} seed={item.name} size={48} radius={10} />
          {current ? (
            <View
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(0, 0, 0, 0.55)',
              }}
            >
              <Sounding playing={holds} color="#fff" />
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ width: 24, alignItems: 'center' }}>
          {current ? (
            <Sounding playing={holds} color={tone.accent} />
          ) : (
            <Text kind="meta" ink="dim" style={TABULAR}>
              {number}
            </Text>
          )}
        </View>
      )}
      <View style={{ flex: 1, gap: 1, opacity: gone ? 0.45 : 1 }}>
        <Line kind="row" ink={current ? 'accent' : 'text'}>
          {item.name}
        </Line>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {item.explicit ? <Explicit /> : null}
          <Line kind="meta" ink="secondary" style={{ flexShrink: 1 }}>
            {sub ?? byline(item)}
          </Line>
        </View>
      </View>
      {onMenu ? (
        <IconButton icon="ellipsis" label={`More for ${item.name}`} onPress={onMenu} color={tone.dim} />
      ) : (
        <Text kind="meta" ink="dim" style={TABULAR}>
          {clock(item.duration_ms)}
        </Text>
      )}
    </Press>
  );
});

/** a line with a picture, two lines of text and whatever ends it. */
export function ThingRow({
  url,
  seed,
  round,
  title,
  sub,
  onPress,
  onLongPress,
  end,
  size = 56,
}: {
  url: string | null;
  seed: string;
  round?: boolean;
  title: string;
  sub: string;
  onPress: () => void;
  onLongPress?: () => void;
  end?: ReactNode;
  size?: number;
}) {
  const tone = useTone();
  const holds = useHolds(seed);
  return (
    <Press
      onPress={onPress}
      onLongPress={onLongPress}
      depth={0.985}
      accessibilityLabel={`${title}, ${sub}`}
      style={{
        minHeight: size + 14,
        paddingHorizontal: GUTTER,
        paddingVertical: 7,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
      }}
    >
      <Art url={url} seed={title} size={size} round={round} radius={12} />
      <View style={{ flex: 1, gap: 2 }}>
        <Line kind="name" ink={holds === null ? 'text' : 'accent'}>
          {title}
        </Line>
        <Line kind="meta" ink="secondary">
          {sub}
        </Line>
      </View>
      {end ?? (holds === null ? null : <Sounding playing={holds} color={tone.accent} />)}
    </Press>
  );
}

/** an icon and a word, for menus and settings. */
export function MenuRow({
  icon,
  label,
  sub,
  onPress,
  color,
  end,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  sub?: string;
  onPress: () => void;
  color?: string;
  end?: ReactNode;
}) {
  const tone = useTone();
  return (
    <Press
      onPress={onPress}
      depth={0.985}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      style={{
        minHeight: 54,
        paddingHorizontal: GUTTER + 2,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
      }}
    >
      <Icon name={icon} size={23} color={color ?? tone.secondary} />
      <View style={{ flex: 1 }}>
        <Line kind="row" style={color ? { color } : undefined}>
          {label}
        </Line>
        {sub ? (
          <Line kind="meta" ink="secondary">
            {sub}
          </Line>
        ) : null}
      </View>
      {end}
    </Press>
  );
}
