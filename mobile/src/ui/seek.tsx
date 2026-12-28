import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { cancelAnimation, Easing, type SharedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { clock } from '@/lib/words';
import { tick } from '@/lib/haptics';
import { positionNow, seek, usePlayer } from '@/playback/store';
import { TABULAR, Text } from './text';
import { Track } from './track';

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

/** where the song is, and the way to another place in it. */
export function SeekLine({ width }: { width: number }) {
  const duration = usePlayer((s) => s.now?.duration ?? 0);
  const progress = useProgress();
  const [dragged, setDragged] = useState<number | null>(null);
  return (
    <View>
      <Track
        width={width}
        share={progress}
        onDrag={setDragged}
        onSettle={(share) => {
          tick();
          setDragged(null);
          seek(share * duration);
        }}
      />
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
