import type { Album, Artist, ArtistRef, Image, Playable, Playlist, Show, Track } from '@/engine/types';

/** 3:07, or 1:02:09 past the hour. */
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const [h, m, rest] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, String(s % 60).padStart(2, '0')];
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`;
}

/** 48 min, or 2 hr 5 min. */
export function length(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  if (!hours) return `${minutes} min`;
  return minutes % 60 ? `${hours} hr ${minutes % 60} min` : `${hours} hr`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Spotify's 2026-12-27 as 27 Dec, with the year unless it is this one. */
export function day(date: string | null, now = new Date()) {
  const [year, month, dayOf] = (date ?? '').split('-').map(Number);
  if (!year) return '';
  const name = month && MONTHS[month - 1];
  if (!name) return String(year);
  const short = dayOf ? `${dayOf} ${name}` : name;
  return year === now.getFullYear() ? short : `${short} ${year}`;
}

// not every engine the app runs on groups digits by itself.
export const count = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
export const counted = (n: number, one: string) => `${count(n)} ${n === 1 ? one : `${one}s`}`;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Spotify's descriptions carry a little HTML. */
export const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>|<\/p>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name: string) => {
      if (!name.startsWith('#')) return ENTITIES[name.toLowerCase()] ?? whole;
      const code = name[1]?.toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export const names = (artists: { name: string }[]) => artists.map((a) => a.name).join(', ');
export const idOf = (uri: string) => uri.split(':').pop() ?? '';
export const kindOf = (uri: string) => uri.split(':').at(-2) ?? '';

/** the smallest image at least `width` wide, or else the largest. */
export function pick(images: Image[] | null | undefined, width: number): string | null {
  let best: Image | undefined;
  for (const image of images ?? []) {
    const [is, was] = [image.width ?? Infinity, best?.width ?? Infinity];
    if (!best || (was >= width ? is >= width && is < was : is > was)) best = image;
  }
  return best?.url || null;
}

export const isEpisode = (item: Playable | Track): item is Extract<Playable, { type: 'episode' }> =>
  'type' in item && item.type === 'episode';

export const artOf = (item: Playable | Track, width: number) =>
  isEpisode(item)
    ? (pick(item.images, width) ?? pick(item.show?.images, width))
    : pick(item.album?.images, width);

export const byline = (item: Playable | Track) =>
  isEpisode(item) ? (item.show?.name ?? 'Podcast') : names(item.artists);

export const ownerOf = (playlist: Playlist) => playlist.owner.display_name ?? 'Spotify';
export const sizeOf = (playlist: Playlist) => playlist.items?.total ?? playlist.tracks?.total ?? null;

export function kindOfAlbum(album: Album) {
  const kind = album.album_group ?? album.album_type;
  if (kind === 'single') return 'Single';
  if (kind === 'compilation') return 'Compilation';
  if (kind === 'appears_on') return 'Appears on';
  return 'Album';
}

/** anything that has a page, or that can be played. */
export type Thing =
  | { kind: 'track'; item: Playable | Track }
  | { kind: 'album'; item: Album }
  | { kind: 'playlist'; item: Playlist }
  | { kind: 'artist'; item: Artist }
  | { kind: 'show'; item: Show };

/** words as they are compared: no capitals, no accents. */
export const folded = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Spotify writes the mark into some notices and leaves it out of others. */
export const signed = ({ text, type }: { text: string; type: string }) =>
  /^\s*(©|℗|\([cp]\))/i.test(text) ? text : `${type === 'P' ? '℗' : '©'} ${text}`;

/** enough of a song to act on, for when only the player has told of it. */
export function standIn(now: {
  uri: string;
  title: string;
  artists: ArtistRef[];
  duration: number;
  episode: boolean;
}): Playable {
  const common = { id: idOf(now.uri), uri: now.uri, name: now.title, duration_ms: now.duration, explicit: false };
  return now.episode
    ? { ...common, type: 'episode', description: '', images: [], release_date: null, resume_point: null, show: null }
    : {
        ...common,
        type: 'track',
        artists: now.artists,
        album: null,
        is_local: now.uri.startsWith('spotify:local'),
        is_playable: null,
      };
}
