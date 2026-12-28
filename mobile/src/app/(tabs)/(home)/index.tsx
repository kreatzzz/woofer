import { useMemo } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { kindOf, names, ownerOf, pick } from '@/lib/words';
import {
  queries,
  useMixes,
  usePlaylists,
  useRecent,
  useSavedShows,
  useTopArtists,
  useTopSongs,
} from '@/library/queries';
import { go, goTo, openMenu } from '@/nav';
import { play, toggle, useHolds, usePlayer } from '@/playback/store';
import { SIGNATURE } from '@/theme/color';
import { Art } from '@/ui/art';
import { Button, PlayPill } from '@/ui/button';
import { LIKED } from '@/ui/mark';
import { Ground, Notice, useDockSpace } from '@/ui/page';
import { Press } from '@/ui/press';
import { GUTTER, SongRow } from '@/ui/row';
import { EmptySleeves, Feature, Person, Place, Record, SectionTitle, Shelf, Sleeve } from '@/ui/sleeve';
import { Text } from '@/ui/text';
import { usePlayingPalette } from '@/ui/tone';

const SMALL = { minHeight: 36, paddingVertical: 6, paddingHorizontal: 15 } as const;

const greeting = (hour: number) =>
  hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

type Recent = { uri: string; title: string; sub: string; art: string | null };

/** the records and playlists lately played, newest first, each once. */
function useRecentThings() {
  const recent = useRecent();
  const playlists = usePlaylists();
  const things = useMemo(() => {
    const found = new Map<string, Recent>();
    for (const { track, context } of recent.data ?? []) {
      const list = context && playlists.rows.find((p) => p.uri === context.uri);
      if (list) {
        found.set(list.uri, {
          uri: list.uri,
          title: list.name,
          sub: ownerOf(list),
          art: pick(list.images, 300),
        });
      } else if (track.album && kindOf(context?.uri ?? 'x:album:x') !== 'playlist') {
        const { uri, name, artists, images } = track.album;
        if (!found.has(uri)) found.set(uri, { uri, title: name, sub: names(artists), art: pick(images, 300) });
      }
    }
    return [...found.values()];
  }, [recent.data, playlists.rows]);
  return { ...recent, things };
}

export default function Home() {
  const palette = usePlayingPalette('quiet');
  const { top } = useSafeAreaInsets();
  const space = useDockSpace();
  const user = usePlayer((s) => s.user);
  const recent = useRecentThings();
  const topSongs = useTopSongs();
  const artists = useTopArtists();
  const mixes = useMixes();
  const playlists = usePlaylists();
  const shows = useSavedShows();
  const [first, ...rest] = recent.things;
  const songs = topSongs.rows.slice(0, 5);

  return (
    <Ground palette={palette}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: space + 12 }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            progressViewOffset={top}
            tintColor={palette.dim}
            onRefresh={() => void queries.invalidateQueries()}
          />
        }
      >
        <View
          style={{
            paddingTop: top + 14,
            paddingHorizontal: GUTTER,
            paddingBottom: 18,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <Text kind="display" accessibilityRole="header" style={{ flex: 1 }}>
            {greeting(new Date().getHours())}
          </Text>
          <Press onPress={() => go('settings')} accessibilityLabel="You and settings" hitSlop={6}>
            <Art url={pick(user?.images, 100)} seed={user?.id ?? 'you'} size={40} round />
          </Press>
        </View>

        {first ? <LastPlayed thing={first} /> : null}
        {recent.error && !recent.data ? (
          <Notice
            title="Spotify didn't answer"
            body={recent.error.message}
            action={{ label: 'Try again', onPress: () => void queries.invalidateQueries() }}
          />
        ) : null}

        {recent.isPending || rest.length ? (
          <Shelf title="Played lately">
            {recent.isPending ? <EmptySleeves /> : null}
            {rest.slice(0, 12).map((thing) => {
              const Card = kindOf(thing.uri) === 'playlist' ? Sleeve : Record;
              return (
                <Card
                  key={thing.uri}
                  url={thing.art}
                  seed={thing.uri}
                  title={thing.title}
                  sub={thing.sub}
                  onPress={() => goTo(thing.uri)}
                  width={158}
                />
              );
            })}
          </Shelf>
        ) : null}

        {playlists.rows.length ? (
          <View style={{ marginTop: 30, gap: 8 }}>
            <View style={{ marginBottom: 5 }}>
              <SectionTitle title="Jump back in" />
            </View>
            <Place
              url={null}
              seed="liked"
              title={LIKED}
              sub="Everything you saved"
              field={SIGNATURE}
              onPress={() => go('liked')}
            />
            {playlists.rows.slice(0, 4).map((list) => (
              <Place
                key={list.id}
                url={pick(list.images, 120)}
                seed={list.uri}
                title={list.name}
                sub={ownerOf(list)}
                onPress={() => goTo(list.uri)}
                onLongPress={() => openMenu({ kind: 'playlist', item: list })}
              />
            ))}
          </View>
        ) : null}

        {mixes.data?.length ? (
          <Shelf title="Made for you">
            {mixes.data.map((mix) => (
              <Sleeve
                key={mix.id}
                url={pick(mix.images, 300)}
                seed={mix.uri}
                title={mix.name}
                sub="Spotify"
                onPress={() => goTo(mix.uri)}
                onLongPress={() => openMenu({ kind: 'playlist', item: mix })}
              />
            ))}
          </Shelf>
        ) : null}

        {songs.length ? (
          <View style={{ marginTop: 30, gap: 6 }}>
            <SectionTitle
              title="On repeat"
              action={<Button label="See all" onPress={() => go('top-songs')} style={SMALL} />}
            />
            <View>
              {songs.map((song, i) => (
                <SongRow
                  key={song.uri}
                  item={song}
                  onPress={() =>
                    play({ uris: topSongs.rows.map((s) => s.uri), from: { index: i }, as: 'top-songs' })
                  }
                  onMenu={() => openMenu({ kind: 'track', item: song })}
                />
              ))}
            </View>
          </View>
        ) : null}

        {artists.data?.length ? (
          <Shelf title="Your artists">
            {artists.data.slice(0, 14).map((artist) => (
              <Person
                key={artist.id}
                url={pick(artist.images, 300)}
                seed={artist.uri}
                title={artist.name}
                sub=""
                onPress={() => goTo(artist.uri)}
              />
            ))}
          </Shelf>
        ) : null}

        {shows.rows.length ? (
          <Shelf title="Podcasts">
            {shows.rows.slice(0, 12).map((show) => (
              <Record
                key={show.id}
                url={pick(show.images, 300)}
                seed={show.uri}
                title={show.name}
                sub={show.publisher}
                onPress={() => goTo(show.uri)}
                onLongPress={() => openMenu({ kind: 'show', item: show })}
              />
            ))}
          </Shelf>
        ) : null}
      </ScrollView>
    </Ground>
  );
}

function LastPlayed({ thing }: { thing: Recent }) {
  const holds = useHolds(thing.uri);
  return (
    <Feature
      url={thing.art}
      seed={thing.uri}
      eyebrow={holds ? 'Playing now' : 'Last played'}
      title={thing.title}
      sub={thing.sub}
      onPress={() => goTo(thing.uri)}
      control={
        <PlayPill
          playing={holds === true}
          onPress={() => (holds === null ? play({ context: thing.uri }) : toggle())}
          width={68}
          height={44}
          icon={21}
        />
      }
    />
  );
}
