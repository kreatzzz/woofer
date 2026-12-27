import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Album } from '@/engine/types';
import { count, kindOfAlbum, pick } from '@/lib/words';
import { useArtist, useArtistAlbums, useArtistOverview } from '@/library/queries';
import { goTo, openMenu } from '@/nav';
import { play } from '@/playback/store';
import { Chips } from '@/ui/chips';
import { Notice, Waiting } from '@/ui/page';
import { IconButton } from '@/ui/press';
import { PlayActions, Room } from '@/ui/room';
import { SongRow, ThingRow } from '@/ui/row';
import { FollowButton } from '@/ui/save';
import { Person, SectionTitle, Shelf } from '@/ui/sleeve';
import { Text } from '@/ui/text';

const KINDS = [
  { value: 'all', label: 'Everything' },
  { value: 'album', label: 'Albums' },
  { value: 'single', label: 'Singles' },
] as const;
type Kind = (typeof KINDS)[number]['value'];
const isOf = (album: Album, kind: Kind) =>
  kind === 'all' || (album.album_group ?? album.album_type) === kind;

export default function ArtistPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uri = `spotify:artist:${id}`;
  const query = useArtist(id);
  const artist = query.data;
  const { data: overview } = useArtistOverview(id);
  const albums = useArtistAlbums(id);
  const [kind, setKind] = useState<Kind>('all');
  const shown = useMemo(() => albums.rows.filter((album) => isOf(album, kind)), [albums.rows, kind]);
  const listeners = overview?.monthly_listeners;
  const followers = artist?.followers?.total;

  return (
    <Room
      art={overview?.header ?? pick(artist?.images, 640)}
      accentFrom={pick(artist?.images, 300)}
      seed={uri}
      title={artist?.name ?? ''}
      details={
        listeners || followers ? (
          <Text kind="meta" ink="secondary">
            {listeners ? `${count(listeners)} listeners a month` : `${count(followers!)} followers`}
          </Text>
        ) : null
      }
      actions={
        artist ? (
          <PlayActions uri={uri}>
            <FollowButton uri={uri} />
            <IconButton
              icon="ellipsis"
              label="More for this artist"
              onPress={() => openMenu({ kind: 'artist', item: artist })}
            />
          </PlayActions>
        ) : query.error ? (
          <Notice title="This didn't load" body={query.error.message} />
        ) : null
      }
      beneath={
        <View style={{ paddingBottom: 6 }}>
          {overview?.top_tracks.length ? (
            <View style={{ marginTop: 10, gap: 4 }}>
              <SectionTitle title="Popular" />
              {overview.top_tracks.slice(0, 5).map((song, i) => (
                <SongRow
                  key={song.uri}
                  item={song}
                  sub={song.album?.name}
                  onPress={() =>
                    play({ uris: overview.top_tracks.map((t) => t.uri), from: { index: i }, as: uri })
                  }
                  onMenu={() => openMenu({ kind: 'track', item: song })}
                />
              ))}
            </View>
          ) : null}
          <View style={{ marginTop: 26, gap: 12 }}>
            <SectionTitle title="Records" />
            <Chips options={KINDS} chosen={kind} onChoose={setKind} />
          </View>
        </View>
      }
      rows={shown}
      more={albums.more}
      keyOf={(album) => album.id}
      renderRow={({ item }) => (
        <ThingRow
          url={pick(item.images, 120)}
          seed={item.uri}
          title={item.name}
          sub={`${kindOfAlbum(item)} · ${item.release_date?.slice(0, 4) ?? ''}`}
          onPress={() => goTo(item.uri)}
          onLongPress={() => openMenu({ kind: 'album', item })}
        />
      )}
      empty={<Waiting of={albums} empty={{ title: 'None of these' }} />}
      foot={
        overview?.related.length ? (
          <Shelf title="Similar artists">
            {overview.related.slice(0, 12).map((other) => (
              <Person
                key={other.id}
                url={pick(other.images, 300)}
                seed={other.uri}
                title={other.name}
                sub=""
                onPress={() => goTo(other.uri)}
              />
            ))}
          </Shelf>
        ) : null
      }
    />
  );
}
