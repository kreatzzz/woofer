import { View } from 'react-native';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTone } from './tone';

const REST = 7;
const HELD = 13;

/** a rounded track that fills from the left and thickens under a finger. */
export function Track({
  width,
  share,
  onDrag,
  onSettle,
}: {
  width: number;
  share: SharedValue<number>;
  /** hears where a held finger is in steps, not in frames, and null when it
   *  lets go of nothing. */
  onDrag?: (share: number | null) => void;
  onSettle: (share: number) => void;
}) {
  const tone = useTone();
  const held = useSharedValue(-1);
  const at = (x: number) => {
    'worklet';
    return Math.min(1, Math.max(0, x / width));
  };
  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    onActivate: (e) => {
      held.set(at(e.x));
    },
    onUpdate: (e) => {
      const before = Math.floor(held.get() * 200);
      held.set(at(e.x));
      if (onDrag && Math.floor(held.get() * 200) !== before) scheduleOnRN(onDrag, held.get());
    },
    onDeactivate: (e) => {
      const settled = held.get();
      held.set(-1);
      if (e.canceled) {
        if (onDrag) scheduleOnRN(onDrag, null);
        return;
      }
      share.set(settled);
      scheduleOnRN(onSettle, settled);
    },
  });
  const tapped = useTapGesture({
    onDeactivate: (e) => {
      if (e.canceled) return;
      share.set(at(e.x));
      scheduleOnRN(onSettle, at(e.x));
    },
  });
  const gesture = useSimultaneousGestures(pan, tapped);

  const swell = useAnimatedStyle(() => ({
    transform: [{ scaleY: withTiming(held.get() < 0 ? REST / HELD : 1, { duration: 140 }) }],
  }));
  const filled = useAnimatedStyle(() => ({
    transform: [{ translateX: ((held.get() < 0 ? share.get() : held.get()) - 1) * width }],
  }));
  return (
    <GestureDetector gesture={gesture}>
      <View hitSlop={{ left: 8, right: 8 }} style={{ width, height: 40, justifyContent: 'center' }}>
        <Animated.View
          style={[
            { width, height: HELD, borderRadius: HELD / 2, overflow: 'hidden', backgroundColor: tone.pressed },
            swell,
          ]}
        >
          <Animated.View
            style={[
              { width, height: HELD, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: tone.text },
              filled,
            ]}
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
