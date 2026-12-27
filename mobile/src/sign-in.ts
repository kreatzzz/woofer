// Spotify's own pages do the asking. they open in the browser sheet over the
// app, and the engine, which hears the answer, says when to put it away.

import * as WebBrowser from 'expo-web-browser';
import { AppState, Platform } from 'react-native';
import { on, send } from '@/engine';
import { WooferEngine } from '../modules/woofer-engine';
import { usePlayer } from '@/playback/store';

let open = false;

async function show(url: string) {
  if (Platform.OS === 'web') return;
  open = true;
  await WebBrowser.openBrowserAsync(url, { showTitle: true, createTask: false });
  // on iPhone this waits for the page to close. Android only says it opened.
  if (Platform.OS === 'ios') closedByHand();
}

/** closing the page while the engine still waits for an answer means no. */
function closedByHand() {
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
  if (Platform.OS === 'android') {
    // the app is only in front again once the page is gone. an answer that is
    // still on its way gets a moment.
    AppState.addEventListener('change', (state) => {
      if (state === 'active' && open) setTimeout(closedByHand, 1500);
    });
  }
  on('openUrl', ({ url }) => void show(url));
  on('auth', ({ status }) => {
    if (status !== 'waiting' && status !== 'starting') putAway();
  });
  on('playback', ({ status }) => {
    if (status === 'ready' || status === 'failed') putAway();
  });
}
