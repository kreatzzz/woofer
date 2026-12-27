// what the engine and the interface say to each other. the engine's side is
// ../../engine/src/wire.rs, and Spotify's shapes are ../../../src/api/models.rs.

import type { Rgb } from '@/theme/color';

export type { Rgb };

export type Image = { url: string; width: number | null; height: number | null };
export type Page<T> = {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  next: string | null;
};
export type ArtistRef = { id: string | null; name: string; uri: string | null };
export type Artist = {
  id: string;
  name: string;
  uri: string;
  images: Image[];
  genres: string[];
  followers: { total: number } | null;
};
export type Album = {
  id: string;
  name: string;
  uri: string;
  album_type: string | null;
  album_group: string | null;
  total_tracks: number | null;
  images: Image[];
  artists: ArtistRef[];
  release_date: string | null;
  tracks: Page<Track> | null;
  copyrights: { text: string; type: string }[];
};
export type Track = {
  id: string | null;
  name: string;
  uri: string;
  duration_ms: number;
  explicit: boolean;
  artists: ArtistRef[];
  album: Album | null;
  is_local: boolean;
  is_playable: boolean | null;
};
export type Show = {
  id: string;
  name: string;
  uri: string;
  publisher: string;
  description: string;
  images: Image[];
  total_episodes: number | null;
  episodes: Page<Episode> | null;
};
export type Episode = {
  id: string;
  name: string;
  uri: string;
  duration_ms: number;
  description: string;
  images: Image[];
  release_date: string | null;
  explicit: boolean;
  resume_point: { fully_played: boolean; resume_position_ms: number } | null;
  show: Show | null;
};
export type Playable = ({ type: 'track' } & Track) | ({ type: 'episode' } & Episode);
export type Playlist = {
  id: string;
  name: string;
  uri: string;
  description: string | null;
  images: Image[];
  owner: { id: string | null; display_name: string | null };
  public: boolean | null;
  collaborative: boolean;
  snapshot_id: string | null;
  tracks: { total: number } | null;
  /** the 2026 name for `tracks`. */
  items: { total: number } | null;
};
export type PlaylistItem = {
  added_at: string | null;
  added_by: { id: string | null } | null;
  item: Playable | null;
  track: Playable | null;
};
export type Device = {
  id: string | null;
  name: string;
  type: string;
  is_active: boolean;
  is_restricted: boolean;
  volume_percent: number | null;
};
export type PlaybackState = {
  device: Device | null;
  is_playing: boolean;
  progress_ms: number | null;
  item: Playable | null;
  shuffle_state: boolean;
  repeat_state: string;
  context: { uri: string; type: string } | null;
};
export type Queue = { currently_playing: Playable | null; queue: Playable[] };
export type SearchResults = {
  tracks: Page<Track> | null;
  artists: Page<Artist> | null;
  albums: Page<Album> | null;
  playlists: Page<Playlist> | null;
  shows: Page<Show> | null;
  episodes: Page<Episode> | null;
};
export type User = {
  id: string;
  display_name: string | null;
  product: string | null;
  images: Image[];
};

export type Lyrics = {
  lines: { at_ms: number | null; text: string }[];
  synced: boolean;
  instrumental: boolean;
};
export type Translation = { romanized: (string | null)[]; translated: (string | null)[] };
export type ArtistOverview = {
  header: string | null;
  monthly_listeners: number | null;
  top_tracks: Track[];
  related: Artist[];
};
export type Receiver = { name: string; address: string; port: number; path: string };

export type Repeat = 'off' | 'context' | 'track';
export type PlayRequest = {
  context_uri: string | null;
  uris: string[];
  offset_uri: string | null;
  offset_position: number | null;
  position_ms: number;
};
export type RemoteAction =
  | 'Play'
  | 'Pause'
  | 'Next'
  | 'Previous'
  | 'Seek'
  | 'Volume'
  | 'Shuffle'
  | 'Repeat';

export type LoadSpec = {
  contextUri?: string | null;
  uris?: string[];
  offsetUri?: string | null;
  offsetIndex?: number | null;
  positionMs?: number;
  play: boolean;
  shuffle?: boolean | null;
  repeat?: Repeat | null;
  autoplay?: boolean;
};

export type Config = {
  deviceName: string;
  bitrate: number;
  normalisation: boolean;
  autoplay: boolean;
  gapless: boolean;
  cacheMb: number;
};

/** every request and what its answer holds. */
export type Answers = {
  Devices: Device[];
  PlaybackState: PlaybackState | null;
  Queue: Queue;
  RecentlyPlayed: { track: Track; context: { uri: string } | null }[];
  TopTracks: Page<Track>;
  TopArtists: Artist[];
  Discover: Playlist[];
  MyPlaylists: Page<Playlist>;
  Playlist: Playlist;
  PlaylistItems: Page<PlaylistItem>;
  CreatePlaylist: Playlist;
  UpdatePlaylist: null;
  AddToPlaylist: string | null;
  RestoreToPlaylist: string | null;
  RemoveFromPlaylist: string | null;
  FollowPlaylist: null;
  SavedTracks: Page<{ added_at: string | null; track: Track }>;
  SavedAlbums: Page<{ album: Album }>;
  FollowedArtists: { items: Artist[]; cursors: { after: string | null } | null };
  SavedShows: Page<{ show: Show }>;
  SavedEpisodes: Page<{ episode: Episode }>;
  SetSaved: null;
  Contains: boolean[];
  Search: SearchResults;
  Artist: Artist;
  ArtistAlbums: Page<Album>;
  Album: Album;
  AlbumTracks: Page<Track>;
  Show: Show;
  ShowEpisodes: Page<Episode>;
  Track: Track;
  Remote: null;
  Transfer: null;
  ShufflePlay: null;
  AddToQueue: null;
};

export type LocalTrack = {
  uri: string;
  title: string;
  artists: string[];
  album: string;
  artUrl: string | null;
  artSmallUrl: string | null;
  durationMs: number;
  isEpisode: boolean;
};
export type LocalState = {
  playback: 'stopped' | 'loading' | 'playing' | 'paused';
  track: LocalTrack | null;
  trackSequence: number;
  positionMs: number;
  volume: number;
  shuffle: boolean;
  repeat: Repeat;
  connected: boolean;
  error: string | null;
  seekSequence: number;
};
export type Auth =
  | { status: 'starting' | 'signedOut' | 'connecting' }
  | { status: 'waiting'; url: string }
  | { status: 'connected'; username: string }
  | { status: 'failed'; message: string };
export type LocalPlayback =
  | { status: 'unavailable' | 'authorizing' | 'connecting' }
  | { status: 'ready'; deviceId: string }
  | { status: 'failed'; message: string };

export type News =
  | { event: 'answer'; id: number; data?: unknown; error?: { message: string; status: number | null } }
  | ({ event: 'auth' } & Auth)
  | ({ event: 'playback' } & LocalPlayback)
  | ({ event: 'local' } & LocalState)
  | { event: 'me'; user: User }
  | { event: 'openUrl'; url: string }
  | { event: 'remoteChanged' }
  | { event: 'remoteVolume'; deviceId: string; volume: number }
  | { event: 'receivers'; receivers: Receiver[] }
  | { event: 'receiverActivated'; name: string; error: string | null }
  | { event: 'accent'; url: string; color: Rgb }
  | { event: 'error'; message: string }
  | { event: 'lyrics'; uri: string; lyrics: Lyrics | null; error: string | null }
  | {
      event: 'translation';
      uri: string;
      target: string;
      translation: Translation | null;
      error: string | null;
    }
  | { event: 'artistOverview'; id: string; overview: ArtistOverview | null; error: string | null }
  | { event: 'userName'; id: string; name: string | null }
  | { event: 'meter'; levels: number[] }
  | { event: 'cacheCleared'; bytes: number };

export type Order =
  | { do: 'ask'; id: number; request: string | Record<string, unknown> }
  | {
      do:
        | 'signIn'
        | 'cancelSignIn'
        | 'signOut'
        | 'startPlayback'
        | 'toggle'
        | 'next'
        | 'previous'
        | 'takeOver'
        | 'reconnect'
        | 'findReceivers'
        | 'clearCache';
    }
  | { do: 'seek'; ms: number }
  | { do: 'volume'; volume: number }
  | { do: 'shuffle' | 'meter'; on: boolean }
  | { do: 'repeat'; mode: Repeat }
  | { do: 'load'; spec: LoadSpec }
  | { do: 'activateReceiver'; receiver: Receiver }
  | {
      do: 'lyrics';
      uri: string;
      artist: string;
      title: string;
      album: string;
      durationMs: number;
    }
  | { do: 'translate'; uri: string; lines: string[]; target: string }
  | { do: 'accent'; url: string }
  | { do: 'userNames'; ids: string[] }
  | { do: 'artistOverview'; id: string }
  | { do: 'configure'; config: Config };

/** the engine, or the sample one that stands in for it. */
export type Engine = {
  /** nothing it says is real: no account, no sound. */
  sample: boolean;
  start(config: Config, listener: (news: News) => void): void;
  send(order: Order): void;
};
