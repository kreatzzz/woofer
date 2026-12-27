import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { send } from '@/engine';
import { usePlayer } from '@/playback/store';
import { css, POSTER_INK, SIGNATURE } from '@/theme/color';
import { curving, Melt } from '@/ui/art';
import { Logo } from '@/ui/logo';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';

const Curves = Animated.createAnimatedComponent(Path);
const GREEN = css(SIGNATURE);
const ROWS = 54;
const STEPS = 18;

/** the green poster: sine waves printed in dark ink, drifting. */
export default function Welcome() {
  const auth = usePlayer((s) => s.auth);
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const waiting = auth.status === 'waiting' || auth.status === 'connecting';
  const big = Math.min(76, width * 0.185);
  const [foot, setFoot] = useState(0);
  return (
    <View style={{ flex: 1, backgroundColor: GREEN }}>
      <StatusBar style="dark" />
      <Waves width={width} height={height} below={foot} />
      <View
        onLayout={(e) => setFoot(e.nativeEvent.layout.height)}
        style={{ paddingTop: top + 26, paddingHorizontal: 26, gap: 20 }}
      >
        <Logo size={46} color={POSTER_INK} />
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.15}
          style={{
            fontFamily: 'Figtree-Bold',
            fontSize: big,
            lineHeight: big * 0.98,
            marginBottom: -big * 0.8,
            letterSpacing: -big * 0.045,
            color: POSTER_INK,
          }}
        >
          {/* Android cuts letters off at the foot of the last line, so the
              last line is an empty one. */}
          Your music, turned up.{'\n\u00a0'}
        </Text>
      </View>
      <View style={{ flex: 1 }} />
      <Melt color={GREEN} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bottom + 230 }} />
      <View style={{ paddingHorizontal: 20, paddingBottom: Math.max(bottom, 20) + 6, gap: 14 }}>
        {auth.status === 'failed' ? (
          <Text
            kind="row"
            accessibilityLiveRegion="polite"
            style={{ color: POSTER_INK, textAlign: 'center', paddingHorizontal: 12 }}
          >
            {auth.message}
          </Text>
        ) : null}
        <Press
          onPress={() => send({ do: waiting ? 'cancelSignIn' : 'signIn' })}
          disabled={auth.status === 'connecting'}
          style={{
            height: 64,
            borderRadius: 32,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            backgroundColor: POSTER_INK,
          }}
        >
          {waiting ? <ActivityIndicator color={GREEN} /> : null}
          <Text kind="name" style={{ fontSize: 18, lineHeight: 24, color: GREEN }}>
            {auth.status === 'waiting' ? 'Cancel' : waiting ? 'Signing in' : 'Continue with Spotify'}
          </Text>
        </Press>
        <Text kind="meta" style={{ color: POSTER_INK, textAlign: 'center' }}>
          You sign in on Spotify's own page.{'\n'}Playing music needs Premium.
        </Text>
      </View>
    </View>
  );
}

/** `below` is where the words end: the highest crest stays under them. */
function Waves({ width, height, below }: { width: number; height: number; below: number }) {
  const still = useReducedMotion();
  const drift = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    drift.set(withRepeat(withTiming(1, { duration: 14_000, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(drift);
  }, [still, drift]);
  const area = useMemo(
    () => ({ w: width, h: height, from: Math.min(0.7, Math.max(0.5, below / height + 0.13)) }),
    [width, height, below],
  );
  const animatedProps = useAnimatedProps(() => {
    let d = '';
    const curve = curving();
    for (let row = 0; row < ROWS; row++) {
      const t = row / ROWS;
      for (let step = 0; step <= STEPS + 1; step++) {
        const x = step / STEPS;
        const wave =
          Math.sin(x * 6.4 + t * 3.5 + drift.get() * 1.5) * 0.085 +
          Math.cos(x * 3.8 - t * 4 - drift.get()) * 0.045;
        d += curve(step, x * area.w, (area.from + 0.5 * t + wave) * area.h);
      }
    }
    return { d };
  });
  return (
    <Svg
      width={width}
      height={height}
      style={{ position: 'absolute' }}
      pointerEvents="none"
      accessibilityElementsHidden
    >
      <Curves animatedProps={animatedProps} stroke={POSTER_INK} strokeOpacity={0.5} strokeWidth={1.3} fill="none" />
    </Svg>
  );
}
