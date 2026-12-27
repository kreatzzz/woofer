import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { on, send } from '@/engine';
import { setVolume, usePlayer } from '@/playback/store';
import { tick } from '@/lib/haptics';
import { useTone } from './tone';

const Bars = Animated.createAnimatedComponent(Path);
const COUNT = 48;
const HEIGHT = 34;

/** the sound itself, low notes first. on another device, where this phone
 *  hears nothing, the bars rest and the row sets that device's volume. */
export function Meter({ width, watching }: { width: number; watching: boolean }) {
  const tone = useTone();
  const away = usePlayer((s) => !!s.now?.device);
  const volume = usePlayer((s) => s.volume);
  const levels = useSharedValue<number[]>([]);
  const lit = useSharedValue(1);

  useEffect(() => {
    lit.set(away ? volume / 100 : 1);
  }, [away, volume, lit]);

  useEffect(() => {
    if (!watching || away) return;
    const stop = on('meter', (news) => levels.set(news.levels));
    send({ do: 'meter', on: AppState.currentState !== 'background' });
    // nobody watches a pocket.
    const state = AppState.addEventListener('change', (now) =>
      send({ do: 'meter', on: now === 'active' }),
    );
    return () => {
      stop();
      state.remove();
      send({ do: 'meter', on: false });
      levels.set([]);
    };
  }, [watching, away, levels]);

  const gap = width / COUNT;
  const draw = (heights: number[], from: number, to: number) => {
    'worklet';
    let path = '';
    for (let i = from; i < to; i++) {
      const reach = Math.max(0.05, (heights[i] ?? 0) * (HEIGHT / 2 - 2));
      const x = (gap * (i + 0.5)).toFixed(1);
      path += `M${x} ${(HEIGHT / 2 - reach).toFixed(1)}V${(HEIGHT / 2 + reach).toFixed(1)}`;
    }
    // an empty path is an error to some renderers.
    return path || 'M0 0';
  };
  // the values are read here, not in `draw`: reanimated only watches what an
  // animated function names itself.
  const bright = useAnimatedProps(() => ({ d: draw(levels.get(), 0, Math.round(lit.get() * COUNT)) }));
  const faint = useAnimatedProps(() => ({ d: draw(levels.get(), Math.round(lit.get() * COUNT), COUNT) }));

  const settle = (share: number) => {
    tick();
    setVolume(Math.round(share * 100));
  };
  const pan = usePanGesture({
    enabled: away,
    activeOffsetX: [-6, 6],
    onUpdate: (e) => {
      lit.set(Math.min(1, Math.max(0, e.x / width)));
    },
    onDeactivate: () => {
      scheduleOnRN(settle, lit.get());
    },
  });

  return (
    <GestureDetector gesture={pan}>
      <View
        accessible={away}
        accessibilityRole="adjustable"
        accessibilityLabel="Volume"
        accessibilityValue={{ min: 0, max: 100, now: volume }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          setVolume(Math.min(100, Math.max(0, volume + (e.nativeEvent.actionName === 'increment' ? 10 : -10))))
        }
        hitSlop={{ top: 8, bottom: 8 }}
        style={{ width, height: HEIGHT }}
      >
        <Svg width={width} height={HEIGHT}>
          <Bars animatedProps={bright} stroke={tone.accent} strokeWidth={3.2} strokeLinecap="round" />
          <Bars animatedProps={faint} stroke={tone.outline} strokeWidth={3.2} strokeLinecap="round" />
        </Svg>
      </View>
    </GestureDetector>
  );
}
