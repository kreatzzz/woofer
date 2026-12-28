import { useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { openStage, type Tab, useNav } from '@/nav';
import { toggle, usePlayer } from '@/playback/store';
import { useSaved, setSaved } from '@/library/saved';
import { Art, Light } from './art';
import { type IconName, Icon } from './icon';
import { NAV, PLAYER } from './page';
import { IconButton, Press } from './press';
import { useProgress } from './seek';
import { Rim } from './sleeve';
import { settleStage, stage } from './stage-motion';
import { Line, Text } from './text';
import { On, usePlayingPalette, useTone } from './tone';

const TABS: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: 'home', label: 'Home', icon: 'house' },
  { tab: 'search', label: 'Search', icon: 'search' },
  { tab: 'library', label: 'Library', icon: 'library' },
];

/** the two pills that float over every page. */
export function Dock({ onTab }: { onTab: (tab: Tab) => void }) {
  const palette = usePlayingPalette('quiet');
  // the player stands in the light of its record, which is dark in both themes.
  const lit = usePlayingPalette('raised', true);
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const some = usePlayer((s) => s.now !== null);
  return (
    <On palette={palette}>
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          bottom: Math.max(bottom, 12),
          left: 0,
          right: 0,
          alignItems: 'center',
          gap: 8,
        }}
      >
        {some ? (
          <On palette={lit}>
            <Player width={Math.min(width - 24, 520)} />
          </On>
        ) : null}
        <Tabs onTab={onTab} />
      </View>
    </On>
  );
}

const SHADOW = '0 6px 22px rgba(0, 0, 0, 0.26)';

function Tabs({ onTab }: { onTab: (tab: Tab) => void }) {
  const tone = useTone();
  const at = useNav((s) => s.tab);
  return (
    <View
      accessibilityRole="tablist"
      style={{
        height: NAV,
        padding: 5,
        borderRadius: NAV / 2,
        flexDirection: 'row',
        backgroundColor: tone.overlay,
        boxShadow: SHADOW,
      }}
    >
      {TABS.map(({ tab, label, icon }) => {
        const on = tab === at;
        return (
          <Press
            key={tab}
            onPress={() => onTab(tab)}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            style={{
              height: NAV - 10,
              minWidth: 62,
              paddingHorizontal: on ? 18 : 0,
              borderRadius: NAV / 2 - 5,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: on ? tone.pressed : undefined,
            }}
          >
            <Icon name={icon} size={22} color={on ? tone.text : tone.secondary} />
            {on ? (
              <Text kind="name" style={{ fontSize: 15 }} maxFontSizeMultiplier={1.2}>
                {label}
              </Text>
            ) : null}
          </Press>
        );
      })}
    </View>
  );
}

/** what is on. it opens with a tap, or by being pulled up. */
function Player({ width }: { width: number }) {
  const tone = useTone();
  const now = usePlayer((s) => s.now)!;
  const saved = useSaved(now.uri);
  const { height } = useWindowDimensions();
  const progress = useProgress();

  const pull = usePanGesture({
    activeOffsetY: [-8, 8],
    failOffsetX: [-24, 24],
    onUpdate: (e) => {
      stage.set(Math.min(1, Math.max(0, -e.translationY / height)));
    },
    onDeactivate: (e) => {
      const open = !e.canceled && (e.velocityY < -500 || stage.get() > 0.3);
      settleStage(open, -e.velocityY / height);
      if (open) scheduleOnRN(openStage);
    },
  });
  // the pill hands its place to the player as that rises over it.
  const give = useAnimatedStyle(() => ({ opacity: interpolate(stage.get(), [0, 0.25], [1, 0], 'clamp') }));
  const played = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.get() - 1) * width }],
  }));

  return (
    <GestureDetector gesture={pull}>
      <Animated.View
        style={[
          {
            width,
            height: PLAYER,
            borderRadius: PLAYER / 2,
            overflow: 'hidden',
            backgroundColor: tone.ground,
            boxShadow: SHADOW,
          },
          give,
        ]}
      >
        {now.artSmall ? <Light url={now.artSmall} /> : null}
        <Animated.View
          style={[{ position: 'absolute', width, height: PLAYER, backgroundColor: tone.surface }, played]}
        />
        <Rim radius={PLAYER / 2} />
        <Press
          onPress={openStage}
          depth={0.985}
          accessibilityLabel={`${now.title}, ${now.byline}. Open the player`}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 9, paddingRight: 9, gap: 12 }}
        >
          <Art url={now.artSmall} seed={now.title} size={46} radius={23} />
          <View style={{ flex: 1 }}>
            <Line kind="name" style={{ fontSize: 15.5, lineHeight: 20 }} maxFontSizeMultiplier={1.2}>
              {now.title}
            </Line>
            <Line kind="small" ink="secondary" maxFontSizeMultiplier={1.2}>
              {now.device ? `On ${now.device}` : now.byline}
            </Line>
          </View>
          <IconButton
            icon={saved ? 'heart-filled' : 'heart'}
            label={saved ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
            color={saved ? tone.accent : tone.secondary}
            onPress={() => void setSaved(now.uri, !saved)}
            size={21}
            box={40}
          />
          <IconButton
            icon={now.playing ? 'pause-filled' : 'play-filled'}
            label={now.playing ? 'Pause' : 'Play'}
            onPress={toggle}
            size={22}
            box={46}
            filled
          />
        </Press>
      </Animated.View>
    </GestureDetector>
  );
}
