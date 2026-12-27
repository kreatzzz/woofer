// where taps lead. each tab keeps its own trail of pages, and a page opened
// from a tab, the player or a sheet lands on the trail in front.

import { type Href, router } from 'expo-router';
import { create } from 'zustand';
import type { Playlist } from '@/engine/types';
import { idOf, kindOf, type Thing } from '@/lib/words';

export type Tab = 'home' | 'search' | 'library';

export const useNav = create<{
  tab: Tab;
  /** the player, spread over the whole screen. */
  stage: boolean;
  /** what the menu and the playlist sheets are about. */
  thing: Thing | null;
  /** the playlist the thing was found in, when its songs can be removed. */
  within: Playlist | null;
}>(() => ({ tab: 'home', stage: false, thing: null, within: null }));

export const openStage = () => useNav.setState({ stage: true });
export const closeStage = () => useNav.setState({ stage: false });

/** opens a page such as `album/abc` in the tab in front. */
export function go(page: string) {
  closeStage();
  router.push(`/(tabs)/(${useNav.getState().tab})/${page}` as Href);
}

const PAGES = new Set(['album', 'playlist', 'artist', 'show']);

export function goTo(uri: string) {
  if (uri.endsWith(':collection')) return go('liked');
  if (PAGES.has(kindOf(uri))) go(`${kindOf(uri)}/${idOf(uri)}`);
}

type Sheet = '/queue' | '/devices' | '/menu' | '/add-to' | '/playlist-form';
export const openSheet = (sheet: Sheet) => router.push(sheet as Href);

export function openMenu(thing: Thing, within: Playlist | null = null) {
  useNav.setState({ thing, within });
  openSheet('/menu');
}

/** leaves the sheet and then does something, so the two never overlap. */
export function leaveSheet(then?: () => void) {
  if (router.canGoBack()) router.back();
  if (then) setTimeout(then, 60);
}
