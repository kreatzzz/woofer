import { useMemo } from 'react';
import { counted } from '@/lib/words';
import { useLiked } from '@/library/queries';
import { openMenu } from '@/nav';
import { play, usePlayer } from '@/playback/store';
import { SIGNATURE, toned } from '@/theme/color';
import { Waiting } from '@/ui/page';
import { PlayActions, Room } from '@/ui/room';
import { SongRow } from '@/ui/row';
import { Text } from '@/ui/text';
import { useDark } from '@/ui/tone';

/** the one page that is always green. */
export default function Liked() {
  const dark = useDark();
  const palette = useMemo(() => toned(SIGNATURE, 'room', dark), [dark]);
  const liked = useLiked();
  const me = usePlayer((s) => s.user?.id);
  // Spotify plays the whole collection by this name, not only what is read.
  const uri = `spotify:user:${me ?? ''}:collection`;
  return (
    <Room
      art={null}
      seed="Liked Songs"
      palette={palette}
      title="Liked Songs"
      details={
        liked.total === null ? null : (
          <Text kind="meta" ink="secondary">
            {counted(liked.total, 'song')}
          </Text>
        )
      }
      actions={<PlayActions uri={uri} />}
      rows={liked.rows}
      more={liked.more}
      keyOf={(song, i) => `${i}${song.uri}`}
      renderRow={({ item }) => (
        <SongRow
          item={item}
          onPress={() => play({ context: uri, from: { uri: item.uri } })}
          onMenu={() => openMenu({ kind: 'track', item })}
        />
      )}
      empty={
        <Waiting
          of={liked}
          empty={{ title: 'No liked songs yet', body: 'Press the heart on a song and it turns up here.' }}
        />
      }
    />
  );
}
