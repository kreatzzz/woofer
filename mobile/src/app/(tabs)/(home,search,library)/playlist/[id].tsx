import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { counted, ownerOf, pick, plain, sizeOf } from '@/lib/words';
import { usePlaylist, usePlaylistRows } from '@/library/queries';
import { check } from '@/library/saved';
import { openMenu } from '@/nav';
import { play, usePlayer } from '@/playback/store';
import { Waiting } from '@/ui/page';
import { IconButton } from '@/ui/press';
import { PlayActions, Room } from '@/ui/room';
import { SongRow } from '@/ui/row';
import { SaveButton } from '@/ui/save';
import { Text } from '@/ui/text';

export default function PlaylistPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uri = `spotify:playlist:${id}`;
  const query = usePlaylist(id);
  const list = query.data;
  const rows = usePlaylistRows(id);
  const me = usePlayer((s) => s.user?.id);
  const mine = !!me && list?.owner.id === me;
  const editable = mine || list?.collaborative;
  const size = (list && sizeOf(list)) ?? rows.total;
  const about = plain(list?.description ?? '');

  useEffect(() => check([uri]), [uri]);

  return (
    <Room
      art={pick(list?.images, 640)}
      accentFrom={pick(list?.images, 300)}
      seed={uri}
      title={list?.name ?? ''}
      details={
        list ? (
          <>
            {about ? (
              <Text ink="secondary" numberOfLines={3}>
                {about}
              </Text>
            ) : null}
            <Text kind="meta" ink="secondary">
              {mine ? 'Yours' : ownerOf(list)}
              {size === null ? '' : ` · ${counted(size, 'song')}`}
            </Text>
          </>
        ) : null
      }
      actions={
        list ? (
          <PlayActions uri={uri}>
            {mine ? null : <SaveButton uri={uri} what="playlist" />}
            <IconButton
              icon="ellipsis"
              label="More for this playlist"
              onPress={() => openMenu({ kind: 'playlist', item: list })}
            />
          </PlayActions>
        ) : null
      }
      rows={rows.rows}
      more={rows.more}
      keyOf={(row) => row.key}
      renderRow={({ item: { item, index } }) => (
        <SongRow
          item={item}
          onPress={() => play({ context: uri, from: { index, uri: item.uri } })}
          onMenu={() => openMenu({ kind: 'track', item }, editable ? list : null)}
        />
      )}
      empty={
        <Waiting
          of={query.error ? query : rows}
          empty={{
            title: 'Nothing in it yet',
            body: mine ? 'Find a song, open its menu, and add it here.' : undefined,
          }}
        />
      }
    />
  );
}
