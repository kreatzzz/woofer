import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { clock } from '@/lib/words';
import { tick } from '@/lib/haptics';
import { positionNow, seek, usePlayer } from '@/playback/store';
import { TABULAR, Text } from './text';
import { useTone } from './tone';

const EASE = Easing.bezier(0.23, 1, 0.32, 1);

/** the share of the song that has played, moving on the interface's own
 *  thread: react hears about it only when the song, the place or the state
 *  changes. */
export function useProgress(): SharedValue<number> {
  const progress = useSharedValue(0);
  const position = usePlayer((s) => s.position);
  const duration = usePlayer((s) => s.now?.duration ?? 0);
  const moving = usePlayer((s) => !!s.now?.playing && !s.now.loading);
  useEffect(() => {
    const ms = positionNow();
    progress.set(duration ? Math.min(1, ms / duration) : 0);
    if (moving && duration) {
      progress.set(withTiming(1, { duration: Math.max(0, duration - ms), easing: Easing.linear }));
    }
    return () => cancelAnimation(progress);
  }, [position, duration, moving, progress]);
  return progress;
}

const WAVELENGTH = 34;
const HEIGHT = 44;
const REACH = 5;

function sine(width: number) {
  const steps = Math.ceil((width + WAVELENGTH) / 4);
  let path = `M0 ${HEIGHT / 2}`;
  for (let i = 1; i <= steps; i++) {
    const x = i * 4;
    path += `L${x} ${(HEIGHT / 2 + Math.sin((x / WAVELENGTH) * Math.PI * 2) * REACH).toFixed(2)}`;
  }
  return path;
}

/** a sine wave as far as the song has played, and a flat rail after it. it
 *  lies flat when the song pauses. */
export function SeekLine({ width }: { width: number }) {
  const tone = useTone();
  const still = useReducedMotion();
  const playing = usePlayer((s) => !!s.now?.playing && !s.now.loading);
  const duration = usePlayer((s) => s.now?.duration ?? 0);
  const progress = useProgress();
  const held = useSharedValue(-1);
  const phase = useSharedValue(0);
  const swell = useSharedValue(playing ? 1 : 0);
  const [dragged, setDragged] = useState<number | null>(null);

  useEffect(() => {
    swell.set(withTiming(playing ? 1 : 0, { duration: 260, easing: EASE }));
    if (!playing || still) return cancelAnimation(phase);
    phase.set(0);
    phase.set(withRepeat(withTiming(1, { duration: 1_500, easing: Easing.linear }), -1));
    return () => cancelAnimation(phase);
  }, [playing, still, phase, swell]);

  const commit = (share: number) => {
    tick();
    setDragged(null);
    seek(share * duration);
  };
  const share = (x: number) => {
    'worklet';
    return Math.min(1, Math.max(0, x / width));
  };
  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    onActivate: (e) => {
      held.set(share(e.x));
    },
    onUpdate: (e) => {
      const before = Math.floor(held.get() * 200);
      held.set(share(e.x));
      // the label follows in steps, not in frames.
      if (Math.floor(held.get() * 200) !== before) scheduleOnRN(setDragged, held.get());
    },
    onDeactivate: (e) => {
      const at = held.get();
      held.set(-1);
      if (e.canceled) scheduleOnRN(setDragged, null);
      else {
        progress.set(at);
        scheduleOnRN(commit, at);
      }
    },
  });
  const tapped = useTapGesture({
    onDeactivate: (e) => {
      if (e.canceled) return;
      progress.set(share(e.x));
      scheduleOnRN(commit, share(e.x));
    },
  });
  const gesture = useSimultaneousGestures(pan, tapped);

  // a window slides over a wave that stays put: two transforms, no layout.
  const place = useDerivedValue(() => (held.get() < 0 ? progress.get() : held.get()) * width);
  const window = useAnimatedStyle(() => ({ transform: [{ translateX: place.get() - width }] }));
  const wave = useAnimatedStyle(() => ({
    transform: [
      { translateX: width - place.get() - phase.get() * WAVELENGTH },
      { scaleY: 0.1 + 0.9 * swell.get() },
    ],
    opacity: swell.get(),
  }));
  const flat = useAnimatedStyle(() => ({ opacity: 1 - swell.get() }));
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: place.get() - 6 }, { scale: withTiming(held.get() < 0 ? 1 : 1.5, { duration: 140 }) }],
  }));
  const rail = useAnimatedStyle(() => ({ transform: [{ translateX: place.get() + 8 }] }));

  return (
    <View>
      <GestureDetector gesture={gesture}>
        <View
          hitSlop={{ left: 8, right: 8 }}
          style={{ width, height: HEIGHT, justifyContent: 'center' }}
        >
          <View style={{ position: 'absolute', width, height: 3, overflow: 'hidden' }}>
            <Animated.View style={[{ width, height: 3, borderRadius: 2, backgroundColor: tone.outline }, rail]} />
          </View>
          <View style={{ position: 'absolute', width, height: HEIGHT, overflow: 'hidden' }}>
            <Animated.View style={[{ width, height: HEIGHT, overflow: 'hidden' }, window]}>
              <Animated.View style={[{ width: width + WAVELENGTH, height: HEIGHT }, wave]}>
                <Svg width={width + WAVELENGTH} height={HEIGHT}>
                  <Path d={sine(width)} stroke={tone.accent} strokeWidth={3} strokeLinecap="round" fill="none" />
                </Svg>
              </Animated.View>
              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    top: HEIGHT / 2 - 1.5,
                    width,
                    height: 3,
                    borderRadius: 2,
                    backgroundColor: tone.accent,
                  },
                  flat,
                ]}
              />
            </Animated.View>
          </View>
          <Animated.View
            style={[
              { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: tone.accent },
              thumb,
            ]}
          />
        </View>
      </GestureDetector>
      <Times dragged={dragged} duration={duration} />
    </View>
  );
}

function Times({ dragged, duration }: { dragged: number | null; duration: number }) {
  const [ms, setMs] = useState(positionNow);
  const position = usePlayer((s) => s.position);
  useEffect(() => {
    setMs(positionNow());
    const timer = setInterval(() => setMs(positionNow()), 500);
    return () => clearInterval(timer);
  }, [position]);
  const at = dragged === null ? ms : dragged * duration;
  return (
    // a screen reader moves through the song here, where the time is known.
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Position in the song"
      accessibilityValue={{ text: `${clock(at)} of ${clock(duration)}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        seek(positionNow() + (e.nativeEvent.actionName === 'increment' ? 15_000 : -15_000))
      }
      style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 }}
    >
      <Text kind="small" ink={dragged === null ? 'dim' : 'text'} style={TABULAR}>
        {clock(at)}
      </Text>
      <Text kind="small" ink="dim" style={TABULAR}>
        {clock(duration)}
      </Text>
    </View>
  );
}
