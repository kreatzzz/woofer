import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SearchResults } from '@/engine/types';
import { keep, recall } from '@/lib/store';
import { kindOfAlbum, names, ownerOf, pick, type Thing } from '@/lib/words';
import { useSearch, useTopArtists } from '@/library/queries';
import { goTo, openMenu } from '@/nav';
import { play } from '@/playback/store';
import { PlayPill } from '@/ui/button';
import { Chips } from '@/ui/chips';
import { Icon } from '@/ui/icon';
import { Ground, Notice, useDockSpace, Waiting } from '@/ui/page';
import { IconButton, Press } from '@/ui/press';
import { GUTTER, SongRow, ThingRow } from '@/ui/row';
import { Feature, Person, SectionTitle, Shelf, Sleeve } from '@/ui/sleeve';
import { Text } from '@/ui/text';
import { usePlayingPalette } from '@/ui/tone';

const SCOPES = [
  { value: 'all', label: 'Everything' },
  { value: 'tracks', label: 'Songs' },
  { value: 'artists', label: 'Artists' },
  { value: 'albums', label: 'Albums' },
  { value: 'playlists', label: 'Playlists' },
  { value: 'shows', label: 'Podcasts' },
] as const;
type Scope = (typeof SCOPES)[number]['value'];

/** a pause this long means the word is finished. */
const PAUSE = 280;

export default function Search() {
  const palette = usePlayingPalette('quiet');
  const { top } = useSafeAreaInsets();
  const space = useDockSpace();
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<Scope>('all');
  const [before, setBefore] = useState(() => recall<string[]>('searches') ?? []);
  const found = useSearch(query);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(typed.trim()), typed.trim() ? PAUSE : 0);
    return () => clearTimeout(timer);
  }, [typed]);

  // only a search that led somewhere is worth offering again.
  const used = () => {
    Keyboard.dismiss();
    if (!query) return;
    const next = [query, ...before.filter((one) => one !== query)].slice(0, 8);
    setBefore(next);
    keep('searches', next);
  };

  return (
    <Ground palette={palette}>
      <View style={{ paddingTop: top + 14, paddingBottom: 10, gap: 12 }}>
        <View
          style={{
            marginHorizontal: GUTTER,
            height: 54,
            borderRadius: 27,
            paddingLeft: 18,
            paddingRight: 6,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            backgroundColor: palette.surface,
          }}
        >
          <Icon name="search" size={21} color={palette.secondary} />
          <TextInput
            ref={field}
            value={typed}
            onChangeText={setTyped}
            onSubmitEditing={() => setQuery(typed.trim())}
            placeholder="Songs, artists, podcasts"
            placeholderTextColor={palette.dim}
            selectionColor={palette.accent}
            cursorColor={palette.accent}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel="Search Spotify"
            maxFontSizeMultiplier={1.3}
            style={{
              flex: 1,
              height: 54,
              fontFamily: 'Figtree-Medium',
              fontSize: 17,
              color: palette.text,
              outlineWidth: 0,
            }}
          />
          {typed ? (
            <IconButton
              icon="x"
              label="Clear"
              size={18}
              color={palette.secondary}
              onPress={() => {
                setTyped('');
                field.current?.focus();
              }}
            />
          ) : null}
        </View>
        {query ? <Chips options={SCOPES} chosen={scope} onChoose={setScope} /> : null}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: space + 12, paddingTop: 6 }}
      >
        {!query ? (
          <Before
            searches={before}
            onChoose={setTyped}
            onClear={() => {
              setBefore([]);
              keep('searches', []);
            }}
          />
        ) : found.data ? (
          <Results results={found.data} scope={scope} query={query} used={used} setScope={setScope} />
        ) : (
          <Waiting of={found} empty={{ title: '' }} />
        )}
      </ScrollView>
    </Ground>
  );
}

function Before({
  searches,
  onChoose,
  onClear,
}: {
  searches: string[];
  onChoose: (query: string) => void;
  onClear: () => void;
}) {
  const artists = useTopArtists();
  return (
    <>
      {searches.length ? (
        <View style={{ marginTop: 10 }}>
          <SectionTitle
            title="Lately"
            action={
              <Press onPress={onClear} hitSlop={12} accessibilityLabel="Forget these searches">
                <Text kind="meta" ink="secondary">
                  Clear
                </Text>
              </Press>
            }
          />
          <View style={{ paddingHorizontal: GUTTER, paddingTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {searches.map((query) => (
              <Suggestion key={query} label={query} onPress={() => onChoose(query)} />
            ))}
          </View>
        </View>
      ) : null}
      {artists.data?.length ? (
        <Shelf title="Start with someone you know">
          {artists.data.slice(0, 12).map((artist) => (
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
      ) : searches.length ? null : (
        <Notice title="What do you want to hear?" />
      )}
    </>
  );
}

function Suggestion({ label, onPress }: { label: string; onPress: () => void }) {
  const palette = usePlayingPalette('quiet');
  return (
    <Press
      onPress={onPress}
      style={{
        minHeight: 40,
        maxWidth: '100%',
        paddingHorizontal: 16,
        borderRadius: 20,
        justifyContent: 'center',
        backgroundColor: palette.surface,
      }}
    >
      <Text kind="row" numberOfLines={1} style={{ fontSize: 15 }}>
        {label}
      </Text>
    </Press>
  );
}

/** the one thing the words most likely meant: something whose name they start,
 *  artists before records before lists. */
function best(results: SearchResults, query: string): Thing | null {
  const said = query.toLowerCase();
  const named = <T extends { name: string }>(items: T[] | undefined) =>
    items?.find((item) => item.name.toLowerCase().startsWith(said));
  const artist = named(results.artists?.items);
  if (artist) return { kind: 'artist', item: artist };
  const album = named(results.albums?.items);
  if (album) return { kind: 'album', item: album };
  const show = named(results.shows?.items);
  if (show) return { kind: 'show', item: show };
  return null;
}

function Best({ thing, used }: { thing: Thing; used: () => void }) {
  if (thing.kind === 'track' || thing.kind === 'playlist') return null;
  const { item } = thing;
  const sub =
    thing.kind === 'album'
      ? `${kindOfAlbum(thing.item)} by ${names(thing.item.artists)}`
      : thing.kind === 'show'
        ? thing.item.publisher
        : 'Artist';
  return (
    <Feature
      url={pick(item.images, 300)}
      seed={item.uri}
      eyebrow="Best match"
      title={item.name}
      sub={sub}
      onPress={() => {
        used();
        goTo(item.uri);
      }}
      onLongPress={() => openMenu(thing)}
      control={
        <PlayPill
          playing={false}
          width={68}
          height={44}
          icon={21}
          onPress={() => {
            used();
            play({ context: item.uri });
          }}
        />
      }
    />
  );
}

function Results({
  results,
  scope,
  query,
  used,
  setScope,
}: {
  results: SearchResults;
  scope: Scope;
  query: string;
  used: () => void;
  setScope: (scope: Scope) => void;
}) {
  const tracks = results.tracks?.items ?? [];
  const artists = results.artists?.items ?? [];
  const albums = results.albums?.items ?? [];
  const playlists = results.playlists?.items ?? [];
  const shows = results.shows?.items ?? [];
  const open = (uri: string) => () => {
    used();
    goTo(uri);
  };
  const shown = { tracks, artists, albums, playlists, shows };
  const nothing = scope === 'all' ? !Object.values(shown).some((s) => s.length) : !shown[scope].length;
  if (nothing) {
    return <Notice title={`Nothing for “${query}”`} body="Check the spelling, or try fewer words." />;
  }
  const all = scope === 'all';
  const top = all ? best(results, query) : null;
  const songs = (all ? tracks.slice(0, 5) : tracks).map((song) => (
    <SongRow
      key={song.uri}
      item={song}
      onPress={() => {
        used();
        play({ uris: [song.uri] });
      }}
      onMenu={() => openMenu({ kind: 'track', item: song })}
    />
  ));

  if (!all) {
    return (
      <>
        {scope === 'tracks' ? songs : null}
        {scope === 'artists'
          ? artists.map((one) => (
              <ThingRow
                key={one.id}
                round
                url={pick(one.images, 120)}
                seed={one.uri}
                title={one.name}
                sub="Artist"
                onPress={open(one.uri)}
              />
            ))
          : null}
        {scope === 'albums'
          ? albums.map((one) => (
              <ThingRow
                key={one.id}
                url={pick(one.images, 120)}
                seed={one.uri}
                title={one.name}
                sub={`${names(one.artists)} · ${one.release_date?.slice(0, 4) ?? ''}`}
                onPress={open(one.uri)}
                onLongPress={() => openMenu({ kind: 'album', item: one })}
              />
            ))
          : null}
        {scope === 'playlists'
          ? playlists.map((one) => (
              <ThingRow
                key={one.id}
                url={pick(one.images, 120)}
                seed={one.uri}
                title={one.name}
                sub={ownerOf(one)}
                onPress={open(one.uri)}
                onLongPress={() => openMenu({ kind: 'playlist', item: one })}
              />
            ))
          : null}
        {scope === 'shows'
          ? shows.map((one) => (
              <ThingRow
                key={one.id}
                url={pick(one.images, 120)}
                seed={one.uri}
                title={one.name}
                sub={one.publisher}
                onPress={open(one.uri)}
                onLongPress={() => openMenu({ kind: 'show', item: one })}
              />
            ))
          : null}
      </>
    );
  }

  return (
    <>
      {top ? <Best thing={top} used={used} /> : null}
      {songs.length ? (
        <View style={{ marginTop: top ? 26 : 6, gap: 4 }}>
          <SectionTitle
            title="Songs"
            action={
              tracks.length > 5 ? (
                <Press onPress={() => setScope('tracks')} hitSlop={12} accessibilityLabel="All songs">
                  <Text kind="meta" ink="secondary">
                    See all
                  </Text>
                </Press>
              ) : null
            }
          />
          <View>{songs}</View>
        </View>
      ) : null}
      {artists.length ? (
        <Shelf title="Artists">
          {artists.map((one) => (
            <Person
              key={one.id}
              url={pick(one.images, 300)}
              seed={one.uri}
              title={one.name}
              sub=""
              onPress={open(one.uri)}
            />
          ))}
        </Shelf>
      ) : null}
      {albums.length ? (
        <Shelf title="Albums">
          {albums.map((one) => (
            <Sleeve
              key={one.id}
              url={pick(one.images, 300)}
              seed={one.uri}
              title={one.name}
              sub={names(one.artists)}
              onPress={open(one.uri)}
              onLongPress={() => openMenu({ kind: 'album', item: one })}
            />
          ))}
        </Shelf>
      ) : null}
      {playlists.length ? (
        <Shelf title="Playlists">
          {playlists.map((one) => (
            <Sleeve
              key={one.id}
              url={pick(one.images, 300)}
              seed={one.uri}
              title={one.name}
              sub={ownerOf(one)}
              onPress={open(one.uri)}
              onLongPress={() => openMenu({ kind: 'playlist', item: one })}
            />
          ))}
        </Shelf>
      ) : null}
      {shows.length ? (
        <Shelf title="Podcasts">
          {shows.map((one) => (
            <Sleeve
              key={one.id}
              url={pick(one.images, 300)}
              seed={one.uri}
              title={one.name}
              sub={one.publisher}
              onPress={open(one.uri)}
              onLongPress={() => openMenu({ kind: 'show', item: one })}
            />
          ))}
        </Shelf>
      ) : null}
    </>
  );
}
