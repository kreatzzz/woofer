import { useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { standIn } from '@/lib/words';
import { useLyrics } from '@/library/queries';
import { useSaved, setSaved } from '@/library/saved';
import { closeStage, go, goTo, openMenu, openSheet, useNav } from '@/nav';
import { next, previous, setRepeat, setShuffle, toggle, usePlayer, type Now } from '@/playback/store';
import { Bled, Light, Melt } from './art';
import { PlayPill } from './button';
import { Icon, type IconName } from './icon';
import { LyricsView } from './lyrics';
import { Fading, type Stop } from './fading';
import { Strewn } from './mark';
import { IconButton, Press } from './press';
import { SeekLine } from './seek';
import { Pull, settleStage, stage } from './stage-motion';
import { Line, Text } from './text';
import { On, usePlayingPalette, useTone } from './tone';

// where the picture gives way to the light it casts.
const PICTURE: readonly Stop[] = [
  [0.56, 1],
  [0.7, 0.84],
  [0.86, 0.32],
  [1, 0],
];

// keeps the buttons over the cover in sight on a busy one.
const SHADE = { borderRadius: 22, backgroundColor: 'rgba(66, 62, 60, 0.55)' } as const;

/** the full player. it is dark in either theme, like the room it is for. */
export function Stage() {
  const open = useNav((s) => s.stage);
  const now = usePlayer((s) => s.now);
  const palette = usePlayingPalette('room', true);
  const { height } = useWindowDimensions();

  // a sheet over the player takes the back button first.
  const covered = (useSegments() as string[])[0] !== '(tabs)';

  useEffect(() => settleStage(open && now !== null), [open, now === null]);
  useEffect(() => {
    if (!open || covered || Platform.OS !== 'android') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      closeStage();
      return true;
    });
    return () => back.remove();
  }, [open, covered]);

  const pull = usePanGesture({
    activeOffsetY: [-12, 12],
    failOffsetX: [-18, 18],
    onUpdate: (e) => {
      stage.set(Math.min(1, Math.max(0, 1 - e.translationY / height)));
    },
    onDeactivate: (e) => {
      const away = !e.canceled && (e.velocityY > 700 || stage.get() < 0.72);
      settleStage(!away, -e.velocityY / height);
      if (away) scheduleOnRN(closeStage);
    },
  });

  const rise = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - stage.get()) * height }],
    borderTopLeftRadius: interpolate(stage.get(), [0.9, 1], [34, 0], 'clamp'),
    borderTopRightRadius: interpolate(stage.get(), [0.9, 1], [34, 0], 'clamp'),
    // nothing is drawn, or touched, once it is away.
    display: stage.get() === 0 ? 'none' : 'flex',
  }));

  if (!now) return null;
  return (
    <On palette={palette}>
      <Animated.View
        accessibilityViewIsModal={open}
        style={[{ position: 'absolute', inset: 0, overflow: 'hidden', backgroundColor: palette.ground }, rise]}
      >
        <GestureDetector gesture={pull}>
          <View style={{ flex: 1 }}>
            <Pull value={pull}>
              <Playing now={now} />
            </Pull>
          </View>
        </GestureDetector>
      </Animated.View>
    </On>
  );
}

function Playing({ now }: { now: Now }) {
  const tone = useTone();
  const { width, height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [words, setWords] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [controls, setControls] = useState(400);
  const inner = Math.min(width - 48, 480);
  const small = inner / Math.min(fontScale, 1.2) < 310;
  const song = usePlayer((s) => s.song);
  const album = song && 'album' in song ? (song.album?.name ?? '') : '';
  const lyrics = useLyrics(words && !now.episode ? { ...now, album } : null);
  // the picture takes what the controls leave, and is cropped a little to do it.
  const picture = Math.min(width * 1.36, height - controls + 84);
  const room = height - controls - top - 52;
  // a tall screen lets the controls breathe instead of leaving a gap.
  const air = Math.min(1, Math.max(0, (height - top - bottom - 640) / 160));

  return (
    <View style={{ flex: 1 }}>
      {now.art ? <Light url={now.artSmall ?? now.art} /> : null}
      <View pointerEvents="none" style={{ opacity: words ? 0 : 1 }}>
        {now.art ? (
          <Fading stops={PICTURE} style={{ width, height: picture, overflow: 'hidden' }}>
            <Bled url={now.art} />
          </Fading>
        ) : (
          <Strewn seed={now.title} width={width} height={picture} inks={tone.faint} />
        )}
      </View>
      <Melt
        color="rgb(0, 0, 0)"
        up
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top + 70, opacity: words ? 0 : 0.55 }}
      />

      <View
        style={{
          position: 'absolute',
          top: top + 4,
          left: 12,
          right: 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={SHADE}>
          <IconButton icon="chevron-down" label="Close the player" onPress={closeStage} color="#fff" size={24} />
        </View>
        <View style={[SHADE, { flexDirection: 'row' }]}>
          {words && lyrics.data && !lyrics.data.instrumental ? (
            <IconButton
              icon="globe"
              label="Translate the lyrics"
              on={translating}
              onPress={() => setTranslating(!translating)}
              color="#fff"
            />
          ) : null}
          <IconButton
            icon="ellipsis"
            label="More for this song"
            color="#fff"
            size={24}
            onPress={() => openMenu({ kind: 'track', item: song ?? standIn(now) })}
          />
        </View>
      </View>

      {words ? (
        <View style={{ position: 'absolute', top: top + 52, left: 24, right: 24, height: room }}>
          <Words query={lyrics} episode={now.episode} uri={now.uri} height={room} translate={translating} />
        </View>
      ) : null}

      <View
        onLayout={(e) => setControls(e.nativeEvent.layout.height)}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingTop: 12,
          paddingBottom: Math.max(bottom, 14) + 4,
          alignItems: 'center',
        }}
      >
        <View style={{ width: inner }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Press
                disabled={!now.albumId && !now.showId}
                accessibilityLabel={`${now.title}. Open the ${now.episode ? 'podcast' : 'album'}`}
                onPress={() => go(now.showId ? `show/${now.showId}` : `album/${now.albumId}`)}
              >
                <Text kind="title" numberOfLines={2}>
                  {now.title}
                </Text>
              </Press>
              <Press
                disabled={!now.artists[0]?.uri}
                accessibilityLabel={`Open ${now.byline}`}
                onPress={() => goTo(now.artists[0]!.uri!)}
                hitSlop={{ top: 2, bottom: 10 }}
              >
                <Line kind="row" ink="secondary" style={{ fontSize: 17, lineHeight: 23 }}>
                  {now.byline}
                </Line>
              </Press>
            </View>
            {/* the drawn heart, not its touch area, lines up with the edge. */}
            <View style={{ marginRight: -8 }}>
              <Heart uri={now.uri} />
            </View>
          </View>

          <View style={{ marginTop: 6 + air * 10 }}>
            <SeekLine width={inner} />
          </View>
          <View style={{ marginTop: 10 + air * 14 }}>
            <Transport now={now} small={small} />
          </View>
          <View style={{ marginTop: 20 + air * 16, flexDirection: 'row', gap: 3 }}>
            <Segment
              first
              icon={small ? undefined : now.device ? 'speaker' : 'cast'}
              label={now.device ?? 'This phone'}
              says={`Playing on ${now.device ?? 'this phone'}. Choose a device`}
              on={!!now.device}
              onPress={() => openSheet('/devices')}
            />
            <Segment icon={small ? undefined : 'mic'} label="Lyrics" on={words} onPress={() => setWords(!words)} />
            <Segment last icon={small ? undefined : 'list-music'} label="Queue" onPress={() => openSheet('/queue')} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** one of the three doors at the foot of the player, cut from one pill. */
function Segment({
  icon,
  label,
  says = label,
  on = false,
  first = false,
  last = false,
  onPress,
}: {
  /** left out where there is only room for the word. */
  icon?: IconName;
  label: string;
  says?: string;
  on?: boolean;
  first?: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  const tone = useTone();
  const [left, right] = [first ? 25 : 7, last ? 25 : 7];
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={says}
      accessibilityState={{ selected: on }}
      style={{
        // a device's name is the longest of the three.
        flex: first ? 1.35 : 1,
        height: 50,
        paddingHorizontal: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        borderTopLeftRadius: left,
        borderBottomLeftRadius: left,
        borderTopRightRadius: right,
        borderBottomRightRadius: right,
        backgroundColor: on ? tone.pressed : tone.surface,
      }}
    >
      {icon ? <Icon name={icon} size={19} color={on ? tone.text : tone.secondary} /> : null}
      <Line
        kind="small"
        ink={on ? 'text' : 'secondary'}
        maxFontSizeMultiplier={1.2}
        style={{ flexShrink: 1, fontSize: 13.5, lineHeight: 18 }}
      >
        {label}
      </Line>
    </Press>
  );
}

function Words({
  query,
  episode,
  uri,
  height,
  translate,
}: {
  query: ReturnType<typeof useLyrics>;
  episode: boolean;
  uri: string;
  height: number;
  translate: boolean;
}) {
  const tone = useTone();
  if (query.data) {
    return <LyricsView key={uri} lyrics={query.data} uri={uri} height={height} translate={translate} />;
  }
  const waiting = query.isFetching;
  return (
    <View style={{ height, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
      {waiting ? (
        <ActivityIndicator color={tone.secondary} />
      ) : (
        <>
          <Text kind="section">{episode ? 'No lyrics for podcasts' : 'No words found'}</Text>
          {query.error ? (
            <Text ink="secondary" style={{ textAlign: 'center' }}>
              {query.error.message}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}

function Heart({ uri }: { uri: string }) {
  const tone = useTone();
  const saved = useSaved(uri);
  return (
    <IconButton
      icon={saved ? 'heart-filled' : 'heart'}
      label={saved ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
      color={saved ? tone.accent : tone.text}
      size={27}
      onPress={() => void setSaved(uri, !saved)}
    />
  );
}

function Transport({ now, small }: { now: Now; small: boolean }) {
  const box = small ? 52 : 62;
  const tone = useTone();
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <IconButton
        icon="shuffle"
        label="Shuffle"
        on={shuffle}
        color={shuffle ? tone.text : tone.secondary}
        onPress={() => setShuffle(!shuffle)}
      />
      <IconButton icon="skip-back-filled" label="Previous" size={26} box={box} filled onPress={previous} />
      <PlayPill
        playing={now.playing}
        loading={now.loading}
        onPress={toggle}
        width={small ? 88 : 108}
        height={small ? 60 : 70}
        icon={32}
      />
      <IconButton icon="skip-forward-filled" label="Next" size={26} box={box} filled onPress={next} />
      <View>
        <IconButton
          icon="repeat"
          label={repeat === 'track' ? 'Repeating this song' : repeat === 'context' ? 'Repeating' : 'Repeat'}
          on={repeat !== 'off'}
          color={repeat === 'off' ? tone.secondary : tone.text}
          onPress={() => setRepeat(repeat === 'off' ? 'context' : repeat === 'context' ? 'track' : 'off')}
        />
        {repeat === 'track' ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 3,
              right: 3,
              width: 16,
              height: 16,
              borderRadius: 8,
              alignItems: 'center',
              backgroundColor: tone.accent,
            }}
          >
            <Text kind="small" allowFontScaling={false} style={{ fontSize: 11, lineHeight: 16, color: tone.onAccent }}>
              1
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
