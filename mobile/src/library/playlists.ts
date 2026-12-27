import { ask } from '@/engine';
import type { Playable, Playlist, PlaylistItem, Track } from '@/engine/types';
import { counted, type Thing } from '@/lib/words';
import { say } from '@/ui/toast';
import { type Pages, queries } from './queries';

const reread = (id: string) =>
  Promise.all(
    [['playlists'], ['playlist', id], ['playlist-rows', id]].map((queryKey) =>
      queries.invalidateQueries({ queryKey }),
    ),
  );

const failed = (what: string) => (error: Error) => say(`${what}. ${error.message}`);

export async function createPlaylist(name: string, description: string, isPublic: boolean) {
  const playlist = await ask('CreatePlaylist', { name, description, public: isPublic });
  void queries.invalidateQueries({ queryKey: ['playlists'] });
  return playlist;
}

export async function updatePlaylist(
  id: string,
  change: { name: string; description: string; public: boolean },
) {
  await ask('UpdatePlaylist', { id, ...change });
  await reread(id);
}

export function addTo(playlist: Playlist, uris: string[]) {
  return ask('AddToPlaylist', {
    playlist_id: playlist.id,
    playlist_name: playlist.name,
    uris,
  }).then(() => {
    say(
      uris.length === 1
        ? `Added to ${playlist.name}`
        : `Added ${counted(uris.length, 'song')} to ${playlist.name}`,
      uris.length === 1
        ? () =>
            void ask('RemoveFromPlaylist', { playlist_id: playlist.id, uris, snapshot_id: null }).then(
              () => reread(playlist.id),
              failed("Couldn't take it out again"),
            )
        : undefined,
    );
    return reread(playlist.id);
  }, failed(`Couldn't add to ${playlist.name}`));
}

/** takes a song out at once, and puts it back where it was if asked to. */
export async function removeFrom(playlist: Playlist, item: Playable | Track) {
  const key = ['playlist-rows', playlist.id];
  const before = queries.getQueryData<Pages<PlaylistItem>>(key);
  const spots: [number, string][] = [];
  let index = 0;
  for (const page of before?.pages ?? []) {
    for (const entry of page.items) {
      if ((entry.item ?? entry.track)?.uri === item.uri) spots.push([index, item.uri]);
      index += 1;
    }
  }
  queries.setQueryData<Pages<PlaylistItem>>(
    key,
    before && {
      ...before,
      pages: before.pages.map((page) => ({
        ...page,
        items: page.items.filter((entry) => (entry.item ?? entry.track)?.uri !== item.uri),
      })),
    },
  );
  try {
    await ask('RemoveFromPlaylist', {
      playlist_id: playlist.id,
      uris: [item.uri],
      snapshot_id: playlist.snapshot_id,
    });
    say(`Removed ${item.name}`, () =>
      ask('RestoreToPlaylist', { playlist_id: playlist.id, entries: spots }).then(
        () => reread(playlist.id),
        failed("Couldn't put it back"),
      ),
    );
    void queries.invalidateQueries({ queryKey: ['playlist', playlist.id] });
  } catch (error) {
    queries.setQueryData(key, before);
    failed(`Couldn't remove ${item.name}`)(error as Error);
  }
}

/** an album goes in as its songs. */
export async function urisOf(thing: Thing) {
  if (thing.kind !== 'album') return [thing.item.uri];
  const uris: string[] = [];
  for (;;) {
    const page = await ask('AlbumTracks', { id: thing.item.id, offset: uris.length });
    uris.push(...page.items.map((track) => track.uri));
    if (!page.items.length || uris.length >= page.total) return uris;
  }
}
