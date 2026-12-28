import { FlashList } from '@shopify/flash-list';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueue } from '@/library/queries';
import { openMenu } from '@/nav';
import { next, play, usePlayer } from '@/playback/store';
import { Art } from '@/ui/art';
import { Waiting } from '@/ui/page';
import { GUTTER, SongRow, Sounding } from '@/ui/row';
import { Sheet } from '@/ui/sheet';
import { Line, Text } from '@/ui/text';
import { useTone } from '@/ui/tone';

export default function QueueSheet() {
  const queue = useQueue();
  const { bottom } = useSafeAreaInsets();
  const uri = usePlayer((s) => s.now?.uri);
  const context = usePlayer((s) => s.context);
  const { refetch } = queue;
  // the queue moved on with the song.
  useEffect(() => void refetch(), [uri, refetch]);
  const rows = queue.data?.queue ?? [];
  return (
    <Sheet title="Up next" fill>
      <FlashList
        data={rows}
        keyExtractor={(item, i) => `${i}${item.uri}`}
        contentContainerStyle={{ paddingBottom: bottom + 20 }}
        ListHeaderComponent={<Current />}
        ListEmptyComponent={
          <Waiting
            of={queue}
            empty={{ title: 'Nothing after this', body: 'Open the menu on any song to line it up.' }}
          />
        }
        renderItem={({ item, index }) => (
          <SongRow
            item={item}
            onPress={() => {
              if (index === 0) return next();
              // inside a list the song keeps its place there; a loose queue
              // plays on from the song that was chosen.
              if (context?.startsWith('spotify:') && !context.startsWith('spotify:artist')) {
                return play({ context, from: { uri: item.uri } });
              }
              play({ uris: rows.slice(index).map((row) => row.uri) });
            }}
            onMenu={() => openMenu({ kind: 'track', item })}
          />
        )}
      />
    </Sheet>
  );
}

function Current() {
  const tone = useTone();
  const now = usePlayer((s) => s.now);
  if (!now) return null;
  return (
    <View
      style={{
        marginHorizontal: GUTTER - 8,
        marginBottom: 10,
        padding: 10,
        borderRadius: 22,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: tone.surface,
      }}
    >
      <Art url={now.artSmall} seed={now.title} size={60} radius={13} />
      <View style={{ flex: 1, gap: 2 }}>
        <Line kind="name">{now.title}</Line>
        <Line kind="meta" ink="secondary">
          {now.byline}
        </Line>
      </View>
      <View style={{ paddingRight: 10 }}>
        <Sounding playing={now.playing} color={tone.accent} />
      </View>
      <Text style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>Playing now</Text>
    </View>
  );
}
