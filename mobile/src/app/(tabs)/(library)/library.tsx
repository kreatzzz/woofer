import { FlashList } from '@shopify/flash-list';
import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { counted, folded, names, ownerOf, pick, sizeOf, type Thing } from '@/lib/words';
import {
  useFollowed,
  useLiked,
  usePlaylists,
  useSavedAlbums,
  useSavedShows,
} from '@/library/queries';
import { go, goTo, openMenu, openSheet, useNav } from '@/nav';
import { usePlayer } from '@/playback/store';
import { SIGNATURE, toned } from '@/theme/color';
import { Print } from '@/ui/art';
import { Button } from '@/ui/button';
import { Chips } from '@/ui/chips';
import { Field } from '@/ui/field';
import { Ground, Notice, PageTitle, Under, useDockSpace, Waiting } from '@/ui/page';
import { IconButton, Press } from '@/ui/press';
import { GUTTER, ThingRow } from '@/ui/row';
import { Text } from '@/ui/text';
import { On, useDark, usePlayingPalette } from '@/ui/tone';

const KINDS = [
  { value: 'playlist', label: 'Playlists' },
  { value: 'album', label: 'Albums' },
  { value: 'artist', label: 'Artists' },
  { value: 'show', label: 'Podcasts' },
] as const;
type Kind = (typeof KINDS)[number]['value'];

const EMPTY: Record<Kind, { title: string; body: string }> = {
  playlist: { title: 'No playlists yet', body: 'Press the plus above to start one.' },
  album: { title: 'No albums yet', body: 'Save one from its page and it stands here.' },
  artist: { title: 'Nobody yet', body: 'Follow an artist and they turn up here.' },
  show: { title: 'No podcasts yet', body: 'Save one from its page and it stands here.' },
};

export default function Library() {
  const palette = usePlayingPalette('quiet');
  const space = useDockSpace();
  const [kind, setKind] = useState<Kind>('playlist');
  const [finding, setFinding] = useState(false);
  const [words, setWords] = useState('');
  const [byName, setByName] = useState(false);
  const me = usePlayer((s) => s.user?.id);
  const playlists = usePlaylists();
  const albums = useSavedAlbums(kind === 'album');
  const artists = useFollowed(kind === 'artist');
  const shows = useSavedShows(kind === 'show');
  const query = { playlist: playlists, album: albums, artist: artists, show: shows }[kind];

  const rows = useMemo<Thing[]>(() => {
    if (kind === 'album') return albums.rows.map((item) => ({ kind, item }));
    if (kind === 'artist') return artists.rows.map((item) => ({ kind, item }));
    if (kind === 'show') return shows.rows.map((item) => ({ kind, item }));
    return playlists.rows.map((item) => ({ kind, item }));
  }, [kind, playlists.rows, albums.rows, artists.rows, shows.rows]);

  const sub = (thing: Thing) => {
    if (thing.kind === 'album') return names(thing.item.artists);
    if (thing.kind === 'show') return thing.item.publisher;
    if (thing.kind !== 'playlist') return 'Artist';
    const size = sizeOf(thing.item);
    const by = thing.item.owner.id === me ? '' : ownerOf(thing.item);
    return [by, size === null ? '' : counted(size, 'song')].filter(Boolean).join(' · ');
  };

  const needle = folded(finding ? words.trim() : '');
  const narrowed = needle !== '' || (finding && byName);
  const shown = useMemo(() => {
    if (!narrowed) return rows;
    const found = rows.filter((row) => folded(`${row.item.name} ${sub(row)}`).includes(needle));
    return byName ? found.sort((a, b) => a.item.name.localeCompare(b.item.name)) : found;
  }, [rows, needle, byName, narrowed, me]);
  // looking through a list, or ordering it, needs all of it.
  useEffect(() => {
    if (narrowed) query.more();
  }, [narrowed, query.data, query.isFetching]);

  return (
    <Ground palette={palette}>
      <PageTitle
        title="Library"
        end={
          <View style={{ flexDirection: 'row' }}>
            <IconButton
              icon="search"
              label={finding ? 'Stop looking' : 'Look in your library'}
              size={22}
              on={finding}
              onPress={() => {
                setFinding(!finding);
                setWords('');
              }}
            />
            <IconButton
              icon="plus"
              label="New playlist"
              size={24}
              onPress={() => {
                useNav.setState({ thing: null });
                openSheet('/playlist-form');
              }}
            />
          </View>
        }
      />
      <View style={{ paddingBottom: 2, gap: 12, zIndex: 1 }}>
        {finding ? (
          <View style={{ marginHorizontal: GUTTER, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Field value={words} onChange={setWords} hint="Find by name" label="Find by name" height={46} autoFocus />
            </View>
            <Button label="A to Z" main={byName} onPress={() => setByName(!byName)} style={{ minHeight: 46 }} />
          </View>
        ) : null}
        <Chips options={KINDS} chosen={kind} onChoose={setKind} />
        <Under />
      </View>
      <FlashList
        key={kind}
        data={shown}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(row) => row.item.uri}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: space + 8, paddingTop: 16 }}
        onEndReached={query.more}
        onEndReachedThreshold={1.5}
        refreshControl={
          <RefreshControl refreshing={false} tintColor={palette.dim} onRefresh={() => void query.refetch()} />
        }
        ListHeaderComponent={kind === 'playlist' && !needle ? <LikedSongs /> : null}
        ListEmptyComponent={
          needle && !query.isPending && !query.error ? (
            <Notice busy={query.isFetching} title={query.isFetching ? undefined : 'Nothing by that name'} />
          ) : (
            <Waiting of={query} empty={EMPTY[kind]} />
          )
        }
        renderItem={({ item: thing }) => (
          <ThingRow
            url={'images' in thing.item ? pick(thing.item.images, 120) : null}
            seed={thing.item.uri}
            round={thing.kind === 'artist'}
            title={thing.item.name}
            sub={sub(thing)}
            onPress={() => goTo(thing.item.uri)}
            onLongPress={() => openMenu(thing)}
          />
        )}
      />
    </Ground>
  );
}

/** green wherever it stands, and wearing its own print. */
function LikedSongs() {
  const dark = useDark();
  const palette = useMemo(() => toned(SIGNATURE, 'raised', dark), [dark]);
  const { total } = useLiked();
  const [width, setWidth] = useState(0);
  return (
    <On palette={palette}>
      <Press
        onPress={() => go('liked')}
        depth={0.985}
        accessibilityLabel="Liked Songs"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{
          height: 104,
          marginHorizontal: GUTTER,
          marginBottom: 10,
          padding: 18,
          borderRadius: 24,
          overflow: 'hidden',
          justifyContent: 'flex-end',
          backgroundColor: palette.ground,
        }}
      >
        <View style={{ position: 'absolute', inset: 0 }}>
          {width ? <Print seed="Liked Songs" width={width} height={104} /> : null}
        </View>
        <Text kind="section">Liked Songs</Text>
        <Text kind="meta" ink="secondary">
          {total === null ? ' ' : counted(total, 'song')}
        </Text>
      </Press>
    </On>
  );
}
