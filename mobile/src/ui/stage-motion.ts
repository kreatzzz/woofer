import { makeMutable, ReduceMotion, withSpring } from 'react-native-reanimated';

/** how far up the full player is: 0 away, 1 over the whole screen. the dock,
 *  the player and the page beneath all read it. */
export const stage = makeMutable(0);

/** lets go of the player, carrying the finger's speed on. */
export function settleStage(open: boolean, velocity = 0) {
  'worklet';
  stage.set(
    withSpring(open ? 1 : 0, {
      duration: 340,
      dampingRatio: 1,
      velocity,
      overshootClamping: true,
      reduceMotion: ReduceMotion.System,
    }),
  );
}
