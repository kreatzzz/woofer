// a stand-in for the engine, for the web and for screenshots: real records,
// no account, no sound. it answers the same questions in the same shapes, so
// nothing above it can tell.

import data from './demo-records.json';
import type {
  Album,
  Answers,
  Artist,
  Config,
  Engine,
  Episode,
  LocalState,
  LocalTrack,
  News,
  Order,
  Page,
  Playable,
  Playlist,
  Rgb,
  Show,
  Track,
} from './types';

const pictures = (url: string) =>
  [640, 300, 120].map((width) => ({ url: `${url}/${width}x${width}bb.jpg`, width, height: width }));

const accents = new Map<string, Rgb>();
const page = <T>(items: T[]): Page<T> => ({ items, total: items.length, limit: 50, offset: 0, next: null });

const records = data.records.map((record, r) => {
  const artist: Artist = {
    id: `artist${r}`,
    uri: `spotify:artist:artist${r}`,
    name: record.artist,
    images: pictures(record.portrait),
    genres: [],
    followers: { total: 412_000 + r * 91_337 },
  };
  const ref = { id: artist.id, name: artist.name, uri: artist.uri };
  const album: Album = {
    id: `album${r}`,
    uri: `spotify:album:album${r}`,
    name: record.name,
    album_type: 'album',
    album_group: null,
    total_tracks: record.tracks.length,
    images: pictures(record.cover),
    artists: [ref],
    release_date: record.released,
    tracks: null,
    copyrights: [{ text: record.label, type: 'C' }],
  };
  const tracks = record.tracks.map(([name, ms, explicit], t): Track => {
    const id = `track${r}x${t}`;
    return {
      id,
      uri: `spotify:track:${id}`,
      name: String(name),
      duration_ms: Number(ms),
      explicit: Boolean(explicit),
      artists: [ref],
      album,
      is_local: false,
      is_playable: true,
    };
  });
  for (const { url } of [...album.images, ...artist.images]) accents.set(url, record.accent as unknown as Rgb);
  return { artist, album, tracks };
});

const shows = data.podcasts.map((podcast, p) => {
  const show: Show = {
    id: `show${p}`,
    uri: `spotify:show:show${p}`,
    name: podcast.name,
    publisher: podcast.publisher,
    description: podcast.about,
    images: pictures(podcast.cover),
    total_episodes: podcast.total,
    episodes: null,
  };
  for (const { url } of show.images) accents.set(url, podcast.accent as unknown as Rgb);
  const episodes = podcast.episodes.map(([name, ms, date, about], e): Episode => ({
    id: `episode${p}x${e}`,
    uri: `spotify:episode:episode${p}x${e}`,
    name: String(name),
    duration_ms: Number(ms),
    description: String(about),
    images: show.images,
    release_date: String(date),
    explicit: false,
    resume_point: { fully_played: e === 3, resume_position_ms: e === 1 ? Number(ms) * 0.4 : 0 },
    show,
  }));
  return { show, episodes };
});

const songs = records.flatMap((record) => record.tracks);
/** a different order for every list, the same one every time. */
const mixed = (step: number, count: number) =>
  Array.from({ length: count }, (_, i) => songs[(i * step + step) % songs.length]!);

const me = { id: 'you', display_name: 'You' };
const lists = (
  [
    ['Evening shelf', 'Slow records for when the lamp goes on.', me, 7, 24],
    ['Kitchen radio', null, me, 11, 18],
    ['Discover Weekly', 'New to you, every Monday.', { id: 'spotify', display_name: 'Spotify' }, 13, 30],
    ['Daily Mix 1', 'Bonobo, Four Tet, Jon Hopkins and more', { id: 'spotify', display_name: 'Spotify' }, 5, 30],
    ['Long drives', null, me, 17, 21],
    ['Release Radar', 'Catch the latest from artists you follow.', { id: 'spotify', display_name: 'Spotify' }, 19, 15],
  ] as const
).map(([name, description, owner, step, count], i) => {
  const tracks = mixed(step, count);
  const playlist: Playlist = {
    id: `list${i}`,
    uri: `spotify:playlist:list${i}`,
    name,
    description,
    // a playlist nobody gave a picture shows its own print.
    images: i === 1 ? [] : tracks[0]!.album!.images,
    owner,
    public: false,
    collaborative: false,
    snapshot_id: '1',
    tracks: null,
    items: { total: tracks.length },
  };
  return { playlist, tracks };
});

const devices = [
  { id: 'here', name: 'This phone', type: 'Smartphone', volume_percent: 100 },
  { id: 'laptop', name: 'Laptop', type: 'Computer', volume_percent: 64 },
  { id: 'kitchen', name: 'Kitchen', type: 'Speaker', volume_percent: 30 },
].map((device) => ({ ...device, is_active: false, is_restricted: false }));

const typed = (track: Track): Playable => ({ type: 'track', ...track });
const saved = new Set([
  ...mixed(3, 26).map((track) => track.uri),
  ...records.slice(0, 6).map((record) => record.album.uri),
  ...records.slice(0, 5).map((record) => record.artist.uri),
  ...shows.map(({ show }) => show.uri),
  ...lists.map(({ playlist }) => playlist.uri),
]);

const byId = <T extends { id: string | null }>(all: T[], id: string) => {
  const found = all.find((one) => one.id === id);
  if (!found) throw new Error('This page has gone missing');
  return found;
};
const albumOf = (id: string) => byId(records.map((r) => r.album), id);
const matching = <T extends { name: string }>(all: T[], query: string, also = (_: T) => '') =>
  all.filter((one) => `${one.name} ${also(one)}`.toLowerCase().includes(query));

type Details = {
  id: string;
  query: string;
  uris: string[];
  uri: string;
  saved: boolean;
  follow: boolean;
  term: string;
  name: string;
  playlist_id: string;
};
type Reply = { [K in keyof Answers]?: (details: Details) => Answers[K] };

const replies: Reply = {
  Devices: () => devices,
  PlaybackState: () => null,
  Queue: () => ({ currently_playing: null, queue: queue.slice(at + 1, at + 30).map((uri) => typed(songOf(uri)!)) }),
  RecentlyPlayed: () =>
    [0, 1, 7, 3, 5, 4, 8].map((r, i) => ({
      track: records[r]!.tracks[1]!,
      context: { uri: i === 1 ? lists[0]!.playlist.uri : records[r]!.album.uri },
    })),
  TopTracks: () => page(mixed(9, 30)),
  TopArtists: () => records.map((record) => record.artist),
  Discover: ({ term }) => lists.map((l) => l.playlist).filter((l) => l.name.startsWith(term)),
  MyPlaylists: () => page(lists.map((l) => l.playlist)),
  Playlist: ({ id }) => byId(lists.map((l) => l.playlist), id),
  PlaylistItems: ({ id }) =>
    page(
      lists
        .find((l) => l.playlist.id === id)!
        .tracks.map((track, i) => ({
          added_at: `2026-0${1 + (i % 9)}-12T10:00:00Z`,
          added_by: { id: 'you' },
          item: typed(track),
          track: null,
        })),
    ),
  AddToPlaylist: () => null,
  RemoveFromPlaylist: () => null,
  RestoreToPlaylist: () => null,
  UpdatePlaylist: () => null,
  CreatePlaylist: ({ name }) => ({ ...lists[1]!.playlist, name }),
  FollowPlaylist: () => null,
  SavedTracks: () => page(mixed(3, 26).map((track) => ({ added_at: '2026-11-02T10:00:00Z', track }))),
  SavedAlbums: () => page(records.slice(0, 6).map(({ album }) => ({ album }))),
  FollowedArtists: () => ({ items: records.slice(0, 7).map((r) => r.artist), cursors: null }),
  SavedShows: () => page(shows.map(({ show }) => ({ show }))),
  SetSaved: ({ uris, saved: is }) => {
    for (const uri of uris) is ? saved.add(uri) : saved.delete(uri);
    return null;
  },
  Contains: ({ uris }) => uris.map((uri) => saved.has(uri)),
  Search: ({ query }) => {
    const q = query.toLowerCase().trim();
    const by = (one: { artists: { name: string }[] }) => one.artists.map((a) => a.name).join(' ');
    return {
      tracks: page(matching(songs, q, by).slice(0, 20)),
      artists: page(matching(records.map((r) => r.artist), q)),
      albums: page(matching(records.map((r) => r.album), q, by)),
      playlists: page(matching(lists.map((l) => l.playlist), q)),
      shows: page(matching(shows.map((s) => s.show), q)),
      episodes: page(matching(shows.flatMap((s) => s.episodes), q)),
    };
  },
  Artist: ({ id }) => byId(records.map((r) => r.artist), id),
  ArtistAlbums: ({ id }) => page([records.find((r) => r.artist.id === id)!.album]),
  Album: ({ id }) => ({
    ...albumOf(id),
    tracks: page(records.find((r) => r.album.id === id)!.tracks.map((t) => ({ ...t, album: null }))),
  }),
  Show: ({ id }) => byId(shows.map((s) => s.show), id),
  ShowEpisodes: ({ id }) => page(shows.find((s) => s.show.id === id)!.episodes),
  Track: ({ id }) => byId(songs, id),
  Remote: () => null,
  Transfer: () => null,
  ShufflePlay: () => null,
  AddToQueue: ({ uri }) => {
    queue.splice(at + 1, 0, uri);
    return null;
  },
};

// ---- a player that only keeps time.

let tell: (news: News) => void = () => {};
let queue: string[] = [];
let at = 0;
let startedAt = 0;
let ending: ReturnType<typeof setTimeout> | undefined;
let metering: ReturnType<typeof setInterval> | undefined;
const local: LocalState = {
  playback: 'stopped',
  track: null,
  trackSequence: 0,
  positionMs: 0,
  volume: 65535,
  shuffle: false,
  repeat: 'off',
  connected: true,
  error: null,
  seekSequence: 0,
};

const songOf = (uri: string) => songs.find((song) => song.uri === uri);
function trackOf(uri: string): LocalTrack | null {
  const song = songOf(uri);
  const episode = shows.flatMap((s) => s.episodes).find((e) => e.uri === uri);
  const images = song?.album?.images ?? episode?.images ?? [];
  const one = song ?? episode;
  return (
    one && {
      uri,
      title: one.name,
      artists: song ? song.artists.map((a) => a.name) : [episode!.show!.name],
      album: song?.album?.name ?? episode?.show?.name ?? '',
      artUrl: images[0]?.url ?? null,
      artSmallUrl: images[2]?.url ?? null,
      durationMs: one.duration_ms,
      isEpisode: !song,
    }
  ) ?? null;
}

const elapsed = () =>
  local.positionMs + (local.playback === 'playing' ? Date.now() - startedAt : 0);

function report(change: Partial<LocalState>) {
  local.positionMs = elapsed();
  startedAt = Date.now();
  Object.assign(local, change);
  clearTimeout(ending);
  if (local.playback === 'playing' && local.track) {
    ending = setTimeout(() => step(1), local.track.durationMs - local.positionMs);
  }
  tell({ event: 'local', ...local });
}

function begin(positionMs = 0) {
  const track = trackOf(queue[at] ?? '');
  report({
    track,
    playback: track ? 'playing' : 'stopped',
    trackSequence: local.trackSequence + 1,
    positionMs,
  });
  if (track) local.positionMs = positionMs;
}

function step(by: number) {
  at = Math.min(queue.length, Math.max(0, at + by));
  begin();
}

const listOf = (uri: string | null) =>
  (uri?.endsWith(':collection') ? mixed(3, 26).map((t) => t.uri) : undefined) ??
  records.find((r) => r.album.uri === uri || r.artist.uri === uri)?.tracks.map((t) => t.uri) ??
  lists.find((l) => l.playlist.uri === uri)?.tracks.map((t) => t.uri) ??
  shows.find((s) => s.show.uri === uri)?.episodes.map((e) => e.uri) ??
  (uri ? [uri] : []);

const LINES = [
  'Lamp still on in the back room',
  'Needle down, the rain begins',
  'You were humming half a tune',
  'I was learning how it ends',
  '',
  'Turn it over, side by side',
  'Every groove a street we know',
  'Leave the window open wide',
  'Let the neighbours hear it go',
  '',
  'Slow light, long night',
  'Nothing here to do',
  'Slow light, long night',
  'One more song or two',
];

function wave() {
  const now = Date.now() / 1000;
  const on = local.playback === 'playing';
  const levels = Array.from({ length: 48 }, (_, i) =>
    on
      ? Math.max(0, (0.95 - i * 0.014) * (0.55 + 0.45 * Math.sin(now * (2 + (i % 5) * 0.7) + i * 1.7)))
      : 0,
  );
  tell({ event: 'meter', levels });
}

export const sample: Engine = {
  sample: true,
  start(_config: Config, listener) {
    tell = listener;
    if (process.env.EXPO_PUBLIC_SAMPLE_SIGNED_OUT === '1') {
      return void setTimeout(() => tell({ event: 'auth', status: 'signedOut' }), 50);
    }
    setTimeout(() => {
      tell({ event: 'auth', status: 'connected', username: 'you' });
      tell({ event: 'me', user: { ...me, product: 'premium', images: [] } });
      tell({ event: 'playback', status: 'ready', deviceId: 'here' });
      queue = records[1]!.tracks.map((t) => t.uri);
      begin(74_000);
      report({ playback: 'paused' });
    }, 50);
  },
  send(order: Order) {
    // an answer never comes back before its question has been asked.
    setTimeout(() => obey(order), 30);
  },
};

function obey(order: Order) {
  switch (order.do) {
    case 'ask': {
      const { id, request } = order;
      const [name, details] = typeof request === 'string' ? [request, {}] : Object.entries(request)[0]!;
      try {
        const reply = replies[name as keyof Answers] as ((d: Details) => unknown) | undefined;
        if (!reply) throw new Error(`The sample engine has no ${name}`);
        tell({ event: 'answer', id, data: reply(details as Details) });
      } catch (error) {
        tell({ event: 'answer', id, error: { message: (error as Error).message, status: 404 } });
      }
      return;
    }
    case 'load': {
      const { contextUri, uris, offsetUri, offsetIndex, positionMs } = order.spec;
      queue = uris?.length ? [...uris] : listOf(contextUri ?? null);
      at = offsetUri ? Math.max(0, queue.indexOf(offsetUri)) : (offsetIndex ?? 0);
      return begin(positionMs);
    }
    case 'toggle':
      return report({ playback: local.playback === 'playing' ? 'paused' : 'playing' });
    case 'next':
      return step(1);
    case 'previous':
      return step(-1);
    case 'seek':
      report({ seekSequence: local.seekSequence + 1 });
      local.positionMs = order.ms;
      return report({});
    case 'shuffle':
      return report({ shuffle: order.on });
    case 'repeat':
      return report({ repeat: order.mode });
    case 'meter':
      clearInterval(metering);
      if (order.on) metering = setInterval(wave, 40);
      return;
    case 'accent':
      return tell({ event: 'accent', url: order.url, color: accents.get(order.url) ?? [84, 229, 150] });
    case 'lyrics': {
      const gap = order.durationMs / (LINES.length + 2);
      return tell({
        event: 'lyrics',
        uri: order.uri,
        error: null,
        lyrics: {
          synced: true,
          instrumental: false,
          lines: LINES.map((text, i) => ({ text, at_ms: Math.round(gap * (i + 1)) })),
        },
      });
    }
    case 'translate':
      return tell({
        event: 'translation',
        uri: order.uri,
        target: order.target,
        error: null,
        translation: { romanized: order.lines.map(() => null), translated: order.lines.map((l) => l || null) },
      });
    case 'artistOverview': {
      const record = records.find((r) => r.artist.id === order.id);
      return tell({
        event: 'artistOverview',
        id: order.id,
        error: record ? null : 'No overview',
        overview: record
          ? {
              header: null,
              monthly_listeners: 2_431_870,
              top_tracks: record.tracks.slice(0, 5),
              related: records.filter((r) => r !== record).map((r) => r.artist),
            }
          : null,
      });
    }
    case 'userNames':
      for (const id of order.ids) tell({ event: 'userName', id, name: id === 'you' ? 'You' : id });
      return;
    case 'findReceivers':
      return tell({
        event: 'receivers',
        receivers: [{ name: 'Living room', address: '192.168.1.20', port: 80, path: '/' }],
      });
    case 'activateReceiver':
      return tell({ event: 'receiverActivated', name: order.receiver.name, error: null });
    case 'signOut':
      return tell({ event: 'auth', status: 'signedOut' });
    case 'signIn':
      return tell({ event: 'auth', status: 'connected', username: 'you' });
    case 'clearCache':
      return tell({ event: 'cacheCleared', bytes: 48_300_000 });
    default:
  }
}
