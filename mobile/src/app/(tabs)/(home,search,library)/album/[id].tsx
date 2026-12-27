import { useLocalSearchParams } from 'expo-router';
import { day, counted, kindOfAlbum, length, names, pick, signed } from '@/lib/words';
import { useAlbum } from '@/library/queries';
import { goTo, openMenu } from '@/nav';
import { play } from '@/playback/store';
import { SaveButton } from '@/ui/save';
import { Waiting } from '@/ui/page';
import { IconButton, Press } from '@/ui/press';
import { Foot, PlayActions, Room } from '@/ui/room';
import { SongRow } from '@/ui/row';
import { Line, Text } from '@/ui/text';

export default function AlbumPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useAlbum(id);
  const album = query.data;
  const uri = `spotify:album:${id}`;
  const artist = album?.artists[0];
  const songs = album?.songs ?? [];
  const lead = names(album?.artists ?? []);
  return (
    <Room
      art={pick(album?.images, 640)}
      accentFrom={pick(album?.images, 300)}
      seed={uri}
      title={album?.name ?? ''}
      details={
        album ? (
          <>
            <Press
              disabled={!artist?.uri}
              onPress={() => goTo(artist!.uri!)}
              accessibilityLabel={`Open ${lead}`}
              style={{ alignSelf: 'flex-start', maxWidth: '100%' }}
            >
              <Line kind="name" ink="accent" style={{ fontSize: 17 }}>
                {lead}
              </Line>
            </Press>
            <Text kind="meta" ink="secondary">
              {kindOfAlbum(album)} · {album.release_date?.slice(0, 4)} · {counted(songs.length, 'song')},{' '}
              {length(songs.reduce((ms, song) => ms + song.duration_ms, 0))}
            </Text>
          </>
        ) : null
      }
      actions={
        album ? (
          <PlayActions uri={uri}>
            <SaveButton uri={uri} what="album" />
            <IconButton
              icon="ellipsis"
              label="More for this album"
              onPress={() => openMenu({ kind: 'album', item: album })}
            />
          </PlayActions>
        ) : null
      }
      rows={songs}
      keyOf={(song, i) => `${i}${song.uri}`}
      renderRow={({ item, index }) => (
        <SongRow
          item={item}
          number={index + 1}
          onPress={() => play({ context: uri, from: { uri: item.uri } })}
          onMenu={() => openMenu({ kind: 'track', item })}
        />
      )}
      empty={<Waiting of={query} empty={{ title: 'Nothing on this record' }} />}
      foot={
        album ? (
          <Foot>
            <Text kind="meta" ink="dim">
              Released {day(album.release_date)}
            </Text>
            {[...new Set(album.copyrights.map(signed))].map((text) => (
              <Text key={text} kind="small" ink="dim">
                {text}
              </Text>
            ))}
          </Foot>
        ) : null
      }
    />
  );
}
