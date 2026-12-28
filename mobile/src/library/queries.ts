// everything read from Spotify, by the page that shows it.

import {
  type InfiniteData,
  QueryClient,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { ask, AskError, sendAndHear } from '@/engine';
import type { Page, Playable, Rgb } from '@/engine/types';
import { remember } from '@/playback/store';
import { check } from './saved';

const MINUTE = 60_000;

export const queries = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * MINUTE,
      gcTime: 60 * MINUTE,
      refetchOnWindowFocus: false,
      // the engine already retries what is worth retrying.
      retry: (tries, error) => tries < 1 && error instanceof AskError && error.status === null,
    },
  },
});

/** pages of a list, one after another, as one flat list. */
function usePaged<T, R>(
  key: readonly unknown[],
  read: (offset: number) => Promise<Page<T>>,
  row: (item: T) => R | null,
  enabled = true,
) {
  const query = useInfiniteQuery({
    queryKey: key,
    enabled,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => read(pageParam),
    getNextPageParam: (page: Page<T>) => {
      const taken = Math.max(page.limit, page.items.length);
      return page.next && taken > 0 ? page.offset + taken : undefined;
    },
  });
  const rows = useMemo(
    () => (query.data?.pages ?? []).flatMap((page) => page.items.map(row).filter((r) => r !== null)),
    // `row` only picks a field out, so it never changes what it means.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query.data],
  );
  const more = () => {
    if (query.hasNextPage && !query.isFetching) void query.fetchNextPage();
  };
  return { ...query, rows, total: query.data?.pages[0]?.total ?? null, more };
}
export type Paged<R> = ReturnType<typeof usePaged<unknown, R>>;

/** songs off a page are remembered, and asked about: saved or not? */
function met<T extends Playable | { uri: string }>(items: (T | null | undefined)[]) {
  const real = items.filter((item): item is T => !!item?.uri);
  remember(real as Playable[]);
  check(real.map((item) => item.uri));
}

const generation = 0;

export const useRecent = () =>
  useQuery({
    queryKey: ['recent'],
    staleTime: MINUTE,
    queryFn: async () => {
      const recent = await ask('RecentlyPlayed', { generation });
      met(recent.map((r) => ({ ...r.track, type: 'track' as const })));
      return recent;
    },
  });

export const useTopSongs = (enabled = true) =>
  usePaged(
    ['top-songs'],
    async (offset) => {
      const page = await ask('TopTracks', { offset, full: true, generation });
      met(page.items);
      return page;
    },
    (track) => track,
    enabled,
  );

export const useTopArtists = () =>
  useQuery({ queryKey: ['top-artists'], queryFn: () => ask('TopArtists', { generation }) });

export const useMixes = () =>
  useQuery({
    queryKey: ['mixes'],
    staleTime: 30 * MINUTE,
    queryFn: async () => {
      const found = await Promise.all(
        ['Discover Weekly', 'Daily Mix', 'Release Radar'].map((term) =>
          ask('Discover', { term, generation }).catch(() => []),
        ),
      );
      const wanted = found.flat().filter((p) => p.owner.id === 'spotify');
      return [...new Map(wanted.map((p) => [p.id, p])).values()];
    },
  });

export const usePlaylists = () =>
  usePaged(
    ['playlists'],
    (offset) => ask('MyPlaylists', { offset }),
    (playlist) => playlist,
  );

export const usePlaylist = (id: string) =>
  useQuery({ queryKey: ['playlist', id], queryFn: () => ask('Playlist', { id, generation }) });

export type Row = { key: string; index: number; item: Playable; addedAt: string | null };

export const usePlaylistRows = (id: string) => {
  const paged = usePaged(
    ['playlist-rows', id],
    async (offset) => {
      const page = await ask('PlaylistItems', { id, offset, generation });
      met(page.items.map((entry) => entry.item ?? entry.track));
      return page;
    },
    (entry) => {
      const item = entry.item ?? entry.track;
      return item && { item, addedAt: entry.added_at };
    },
  );
  const rows = useMemo<Row[]>(
    () => paged.rows.map((row, index) => ({ ...row, index, key: `${index}${row.item.uri}` })),
    [paged.rows],
  );
  return { ...paged, rows };
};

export const useLiked = (enabled = true) =>
  usePaged(
    ['liked'],
    async (offset) => {
      const page = await ask('SavedTracks', { offset });
      met(page.items.map((entry) => entry.track));
      return page;
    },
    (entry) => entry.track,
    enabled,
  );

export const useSavedAlbums = (enabled = true) =>
  usePaged(
    ['saved-albums'],
    (offset) => ask('SavedAlbums', { offset }),
    (entry) => entry.album,
    enabled,
  );

export const useSavedShows = (enabled = true) =>
  usePaged(
    ['saved-shows'],
    (offset) => ask('SavedShows', { offset }),
    (entry) => entry.show,
    enabled,
  );

export function useFollowed(enabled = true) {
  const query = useInfiniteQuery({
    queryKey: ['followed'],
    enabled,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => ask('FollowedArtists', { after: pageParam }),
    getNextPageParam: (page) => page.cursors?.after ?? undefined,
  });
  const rows = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
  const more = () => {
    if (query.hasNextPage && !query.isFetching) void query.fetchNextPage();
  };
  return { ...query, rows, more };
}

export const useSearch = (query: string) =>
  useQuery({
    queryKey: ['search', query],
    enabled: query.length > 0,
    // the last answer stays up while the next one is on its way.
    placeholderData: (before) => before,
    queryFn: async () => {
      const found = await ask('Search', { query, serial: 0 });
      met(found.tracks?.items ?? []);
      return found;
    },
  });

export const useAlbum = (id: string) =>
  useQuery({
    queryKey: ['album', id],
    queryFn: async () => {
      const album = await ask('Album', { id });
      const tracks = album.tracks?.items ?? [];
      // the first page comes with the album; long ones are read to the end.
      while (tracks.length < (album.tracks?.total ?? 0)) {
        const page = await ask('AlbumTracks', { id, offset: tracks.length });
        if (!page.items.length) break;
        tracks.push(...page.items);
      }
      // songs on an album page don't name the album they are on.
      const whole = { ...album, tracks: null };
      const named = tracks.map((track) => ({ ...track, album: track.album ?? whole }));
      met(named);
      return { ...whole, songs: named };
    },
  });

export const useArtist = (id: string) =>
  useQuery({
    queryKey: ['artist', id],
    queryFn: async () => {
      const artist = await ask('Artist', { id });
      check([artist.uri]);
      return artist;
    },
  });

export const useArtistOverview = (id: string) =>
  useQuery({
    queryKey: ['artist-overview', id],
    queryFn: async () => {
      const news = await sendAndHear({ do: 'artistOverview', id }, 'artistOverview', (n) => n.id === id);
      if (!news.overview) throw new AskError(news.error ?? 'No overview', null);
      met(news.overview.top_tracks);
      return news.overview;
    },
  });

export const useArtistAlbums = (id: string) =>
  usePaged(
    ['artist-albums', id],
    (offset) => ask('ArtistAlbums', { id, groups: 'album,single,compilation', offset }),
    (album) => album,
  );

export const useShow = (id: string) =>
  useQuery({
    queryKey: ['show', id],
    queryFn: async () => {
      const show = await ask('Show', { id });
      check([show.uri]);
      return show;
    },
  });

export const useEpisodes = (id: string) =>
  usePaged(
    ['episodes', id],
    (offset) => ask('ShowEpisodes', { id, offset }),
    (episode) => episode,
  );

export const useQueue = () =>
  useQuery({
    queryKey: ['queue'],
    staleTime: 0,
    refetchInterval: 20_000,
    queryFn: async () => {
      const queue = await ask('Queue');
      met(queue.queue);
      return queue;
    },
  });

export const useLyrics = (
  song: { uri: string; title: string; byline: string; album: string; duration: number } | null,
) =>
  useQuery({
    queryKey: ['lyrics', song?.uri],
    enabled: !!song,
    staleTime: Infinity,
    queryFn: async () => {
      const { uri, title, byline, album, duration } = song!;
      const news = await sendAndHear(
        { do: 'lyrics', uri, title, artist: byline, album, durationMs: duration },
        'lyrics',
        (n) => n.uri === uri,
      );
      if (news.error) throw new AskError(news.error, null);
      return news.lyrics;
    },
  });

export const useTranslation = (uri: string, lines: string[], target: string, enabled: boolean) =>
  useQuery({
    queryKey: ['translation', uri, target],
    enabled: enabled && lines.length > 0,
    staleTime: Infinity,
    queryFn: async () => {
      const news = await sendAndHear(
        { do: 'translate', uri, lines, target },
        'translation',
        (n) => n.uri === uri && n.target === target,
      );
      if (news.error) throw new AskError(news.error, null);
      return news.translation;
    },
  });

/** the colour a picture votes for and how bright it is out of focus, worked
 *  out by the engine once. */
const useLook = (url: string | null | undefined) =>
  useQuery({
    queryKey: ['accent', url],
    enabled: !!url,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: () => sendAndHear({ do: 'accent', url: url! }, 'accent', (n) => n.url === url),
  }).data;

export const useAccent = (url: string | null | undefined): Rgb | null => useLook(url)?.color ?? null;

/** how much shade a picture out of focus needs for white words to read. */
export const useShade = (url: string | null | undefined) =>
  1 - Math.min(1, (0.075 / Math.max(0.001, useLook(url)?.bright ?? 0.6)) ** (1 / 2.2));

/** forgets one page of a list and what follows, after an edit. */
export function useRefresh() {
  const client = useQueryClient();
  return (...keys: unknown[][]) =>
    Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
}

export type Pages<T> = InfiniteData<Page<T>>;
