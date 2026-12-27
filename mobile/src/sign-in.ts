// Spotify's own pages do the asking. they open in the browser sheet over the
// app, and the engine, which hears the answer, says when to put it away.

import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { on, send } from '@/engine';
import { WooferEngine } from '../modules/woofer-engine';
import { usePlayer } from '@/playback/store';

let open = false;

async function show(url: string) {
  if (Platform.OS === 'web') return;
  open = true;
  await WebBrowser.openBrowserAsync(url, { showTitle: true, createTask: false });
  // on iPhone this waits for the page to close, and closing it by hand while
  // the engine still waits means no. Android only says that it opened.
  if (Platform.OS !== 'ios') return;
  if (open && usePlayer.getState().auth.status === 'waiting') send({ do: 'cancelSignIn' });
  open = false;
}

function putAway() {
  if (!open) return;
  open = false;
  if (Platform.OS === 'ios') void WebBrowser.dismissBrowser();
  else WooferEngine?.comeBack();
}

export function beginSignIn() {
  on('openUrl', ({ url }) => void show(url));
  on('auth', ({ status }) => {
    if (status !== 'waiting' && status !== 'starting') putAway();
  });
  on('playback', ({ status }) => {
    if (status === 'ready' || status === 'failed') putAway();
  });
}
