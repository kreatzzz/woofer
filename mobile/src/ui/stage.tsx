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
import { Melt, MeltedArt } from './art';
import { PlayPill } from './button';
import { Icon } from './icon';
import { LyricsView } from './lyrics';
import { Meter } from './meter';
import { IconButton, Press } from './press';
import { SeekLine } from './seek';
import { Pull, settleStage, stage } from './stage-motion';
import { Line, Text } from './text';
import { On, usePlayingPalette, useTone } from './tone';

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
              <Playing now={now} open={open} />
            </Pull>
          </View>
        </GestureDetector>
      </Animated.View>
    </On>
  );
}

function Playing({ now, open }: { now: Now; open: boolean }) {
  const tone = useTone();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [words, setWords] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [controls, setControls] = useState(400);
  const inner = Math.min(width - 48, 480);
  const song = usePlayer((s) => s.song);
  const album = song && 'album' in song ? (song.album?.name ?? '') : '';
  const lyrics = useLyrics(words && !now.episode ? { ...now, album } : null);
  // the picture takes what the controls leave, and is cropped a little to do it.
  const picture = Math.min(width * 1.24, height - controls + 56);
  const room = height - controls - top - 52;
  // a tall screen lets the controls breathe instead of leaving a gap.
  const air = Math.min(1, Math.max(0, (height - top - bottom - 640) / 160));

  return (
    <View style={{ flex: 1 }}>
      <View style={{ opacity: words ? 0 : 1 }}>
        <MeltedArt url={now.art} seed={now.uri} width={width} height={picture} from={0.56} />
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
        <IconButton icon="chevron-down" label="Close the player" onPress={closeStage} color="#fff" size={24} />
        <View style={{ flexDirection: 'row' }}>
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
            <Transport now={now} />
          </View>
          <View style={{ marginTop: 18 + air * 14 }}>
            <Meter width={inner} watching={open} />
          </View>
          <View
            style={{ marginTop: 8 + air * 10, marginHorizontal: -8, flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            <Press
              onPress={() => openSheet('/devices')}
              accessibilityLabel={`Playing on ${now.device ?? 'this phone'}. Choose a device`}
              style={{ flex: 1, height: 44, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 9 }}
            >
              <Icon name={now.device ? 'speaker' : 'cast'} size={21} color={now.device ? tone.accent : tone.secondary} />
              <Line kind="meta" ink={now.device ? 'accent' : 'secondary'} style={{ flexShrink: 1 }}>
                {now.device ?? 'This phone'}
              </Line>
            </Press>
            <IconButton
              icon="mic"
              label="Lyrics"
              on={words}
              onPress={() => setWords(!words)}
              color={words ? tone.text : tone.secondary}
            />
            <IconButton
              icon="list-music"
              label="Queue"
              onPress={() => openSheet('/queue')}
              color={tone.secondary}
            />
          </View>
        </View>
      </View>
    </View>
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

function Transport({ now }: { now: Now }) {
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
      <IconButton icon="skip-back-filled" label="Previous" size={30} box={54} onPress={previous} />
      <PlayPill
        playing={now.playing}
        loading={now.loading}
        onPress={toggle}
        width={112}
        height={70}
        icon={32}
      />
      <IconButton icon="skip-forward-filled" label="Next" size={30} box={54} onPress={next} />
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
