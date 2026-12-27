import { type ComponentRef, use, useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import type { Lyrics } from '@/engine/types';
import { useTranslation } from '@/library/queries';
import { positionNow, seek, usePlayer } from '@/playback/store';
import { useSettings } from '@/settings';
import { Melt } from './art';
import { Button } from './button';
import { Notice } from './page';
import { Press } from './press';
import { Pull } from './stage-motion';
import { Text } from './text';
import { useTone } from './tone';

/** the last line that has started, or -1 before the first. */
export function lineAt(lyrics: Lyrics, ms: number) {
  let found = -1;
  for (let i = 0; i < lyrics.lines.length; i++) {
    if ((lyrics.lines[i]!.at_ms ?? Infinity) > ms) break;
    found = i;
  }
  return found;
}

/** wakes once per line rather than once per frame. */
function useLine(lyrics: Lyrics) {
  const [line, setLine] = useState(() => lineAt(lyrics, positionNow()));
  const position = usePlayer((s) => s.position);
  const playing = usePlayer((s) => !!s.now?.playing);
  useEffect(() => {
    if (!lyrics.synced) return setLine(-1);
    let timer: ReturnType<typeof setTimeout>;
    const follow = () => {
      const ms = positionNow();
      const at = lineAt(lyrics, ms);
      setLine(at);
      const next = lyrics.lines[at + 1]?.at_ms;
      if (playing && next != null) timer = setTimeout(follow, Math.max(40, next - ms));
    };
    follow();
    return () => clearTimeout(timer);
  }, [lyrics, position, playing]);
  return line;
}

const SPOKEN = [1, 0.46, 0.36, 0.28];

export function LyricsView({
  lyrics,
  uri,
  height,
  translate,
}: {
  lyrics: Lyrics;
  uri: string;
  height: number;
  translate: boolean;
}) {
  const line = useLine(lyrics);
  const language = useSettings((s) => s.language);
  const { data: translation } = useTranslation(
    uri,
    lyrics.lines.map((l) => l.text),
    language,
    translate,
  );
  const tone = useTone();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const tops = useRef<number[]>([]);
  const [following, setFollowing] = useState(true);
  const still = useReducedMotion();
  const pull = use(Pull);

  const recentre = (animated: boolean) => {
    if (!following || !lyrics.synced) return;
    const top = tops.current[Math.max(0, line)];
    if (top !== undefined) scroll.current?.scrollTo({ y: Math.max(0, top - height * 0.3), animated });
  };
  useEffect(() => recentre(!still), [line, following, height]);

  if (lyrics.instrumental) return <Notice title="No words in this one" body="It's an instrumental." />;
  return (
    <View style={{ height }}>
      <ScrollView
        ref={scroll}
        // a flick here reads on; only outside the words does it close the player.
        block={pull ?? undefined}
        showsVerticalScrollIndicator={false}
        onScrollBeginDrag={() => setFollowing(false)}
        // the first layout, and a translation arriving, both move the lines.
        onContentSizeChange={() => recentre(false)}
        contentContainerStyle={{ paddingTop: height * 0.12, paddingBottom: height * 0.6 }}
      >
        {lyrics.lines.map(({ text, at_ms }, i) => {
          const away = lyrics.synced ? Math.min(3, Math.abs(i - Math.max(0, line))) : 0;
          const extra = translate ? (translation?.translated[i] ?? translation?.romanized[i]) : null;
          return (
            <View key={i} onLayout={(e: LayoutChangeEvent) => (tops.current[i] = e.nativeEvent.layout.y)}>
              <Press
                disabled={at_ms === null || !text}
                depth={0.985}
                accessibilityLabel={text || 'Pause in the singing'}
                onPress={() => {
                  seek(at_ms!);
                  setFollowing(true);
                }}
                style={{ paddingVertical: text ? 7 : 12, opacity: SPOKEN[away] }}
              >
                <Text kind="title" style={{ fontSize: 25, lineHeight: 31 }}>
                  {text || '♪'}
                </Text>
                {extra && extra !== text ? (
                  <Text kind="row" ink="secondary" style={{ marginTop: 2 }}>
                    {extra}
                  </Text>
                ) : null}
              </Press>
            </View>
          );
        })}
      </ScrollView>
      <Melt color={tone.ground} up style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 44 }} />
      <Melt color={tone.ground} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: following ? 90 : 150 }} />
      {!following && lyrics.synced ? (
        <View style={{ position: 'absolute', bottom: 8, alignSelf: 'center' }}>
          <Button label="Follow" main onPress={() => setFollowing(true)} style={{ minHeight: 40, paddingVertical: 8 }} />
        </View>
      ) : null}
    </View>
  );
}
