// which songs, albums, artists, playlists and podcasts are in the library.
// rows ask as they appear and are answered in batches.

import { useEffect } from 'react';
import { create } from 'zustand';
import { ask, on } from '@/engine';
import { idOf, kindOf } from '@/lib/words';
import { tap } from '@/lib/haptics';
import { say } from '@/ui/toast';
import { queries } from './queries';

const useSavedStore = create<{ saved: Record<string, boolean> }>(() => ({ saved: {} }));

const asked = new Set<string>();
let waiting: string[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

const BATCH = 40;
const CHECKED = new Set(['track', 'episode', 'album', 'artist', 'show', 'playlist']);

export function check(uris: string[]) {
  for (const uri of uris) {
    if (asked.has(uri) || !CHECKED.has(kindOf(uri))) continue;
    asked.add(uri);
    waiting.push(uri);
  }
  if (waiting.length) timer ??= setTimeout(flush, 60);
}

async function flush() {
  timer = undefined;
  const batches: string[][] = [];
  while (waiting.length) batches.push(waiting.splice(0, BATCH));
  waiting = [];
  for (const uris of batches) {
    try {
      const answers = await ask('Contains', { uris });
      useSavedStore.setState(({ saved }) => {
        const next = { ...saved };
        // a heart pressed while this was on its way knows better.
        uris.forEach((uri, i) => (next[uri] ??= answers[i] ?? false));
        return { saved: next };
      });
    } catch {
      for (const uri of uris) asked.delete(uri);
    }
  }
}

/** whether it is saved, asking Spotify if nothing has yet. */
export function useSaved(uri: string | null | undefined) {
  useEffect(() => {
    if (uri) check([uri]);
  }, [uri]);
  return useSavedStore((s) => (uri ? (s.saved[uri] ?? null) : null));
}

export const isSaved = (uri: string) => useSavedStore.getState().saved[uri] ?? false;

const mark = (uri: string, is: boolean) =>
  useSavedStore.setState(({ saved }) => ({ saved: { ...saved, [uri]: is } }));

const LISTS: Record<string, string> = {
  track: 'liked',
  album: 'saved-albums',
  artist: 'followed',
  show: 'saved-shows',
  playlist: 'playlists',
};

const SAID: Record<string, [string, string]> = {
  track: ['Added to Liked Songs', 'Removed from Liked Songs'],
  artist: ['Following', 'No longer following'],
  episode: ['Episode saved', 'Episode removed'],
};

export async function setSaved(uri: string, saved: boolean, quiet = false) {
  const kind = kindOf(uri);
  const before = isSaved(uri);
  mark(uri, saved);
  tap();
  if (!quiet) {
    const [added, removed] = SAID[kind] ?? ['Added to your library', 'Removed from your library'];
    say(saved ? added : removed, saved ? undefined : () => void setSaved(uri, true, true));
  }
  try {
    await (kind === 'playlist'
      ? ask('FollowPlaylist', { id: idOf(uri), follow: saved })
      : ask('SetSaved', { uris: [uri], saved }));
    const list = LISTS[kind];
    if (list) void queries.invalidateQueries({ queryKey: [list] });
  } catch (error) {
    mark(uri, before);
    say(`That didn't save. ${(error as Error).message}`);
  }
}

// another account has another library.
on('auth', ({ status }) => {
  if (status !== 'signedOut') return;
  asked.clear();
  waiting = [];
  useSavedStore.setState({ saved: {} });
  queries.clear();
});
