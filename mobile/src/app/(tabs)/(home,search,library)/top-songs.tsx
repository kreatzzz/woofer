import { useTopSongs } from '@/library/queries';
import { artOf } from '@/lib/words';
import { openMenu } from '@/nav';
import { play } from '@/playback/store';
import { Waiting } from '@/ui/page';
import { PlayActions, Room } from '@/ui/room';
import { SongRow } from '@/ui/row';
import { Text } from '@/ui/text';

export default function TopSongs() {
  const songs = useTopSongs();
  const uris = songs.rows.map((song) => song.uri);
  const first = songs.rows[0];
  return (
    <Room
      art={first ? artOf(first, 640) : null}
      accentFrom={first ? artOf(first, 300) : null}
      seed="top-songs"
      title="On repeat"
      details={
        <Text kind="meta" ink="secondary">
          What you've played most these last few weeks
        </Text>
      }
      actions={<PlayActions uri="top-songs" uris={uris} />}
      rows={songs.rows}
      more={songs.more}
      keyOf={(song) => song.uri}
      renderRow={({ item, index }) => (
        <SongRow
          item={item}
          onPress={() => play({ uris, from: { index }, as: 'top-songs' })}
          onMenu={() => openMenu({ kind: 'track', item })}
        />
      )}
      empty={
        <Waiting of={songs} empty={{ title: 'Nothing here yet', body: 'Listen for a while and come back.' }} />
      }
    />
  );
}
