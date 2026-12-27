// what is playing, where, and what the listener just asked for. a phone has
// two places music can come from: its own engine, and whichever other device
// Spotify says is playing. everything here follows the desktop's rules
// (../../../src/app.rs), so both apps agree.

import { AppState } from 'react-native';
import { create } from 'zustand';
import { ask, AskError, on, send } from '@/engine';
import type {
  ArtistRef,
  Auth,
  Device,
  LocalPlayback,
  LocalState,
  Playable,
  PlaybackState,
  PlayRequest,
  Receiver,
  RemoteAction,
  Repeat,
  Track,
  User,
} from '@/engine/types';
import { keep, recall } from '@/lib/store';
import { artOf, byline, idOf, isEpisode } from '@/lib/words';
import { useSettings } from '@/settings';
import { say } from '@/ui/toast';

/** a play asked for is believed this long before a report says otherwise. */
const PLAY_HOLD = 6_000;
const SEEK_HOLD = 2_500;
const CONTEXT_HOLD = 8_000;
const REMOTE_FRESH = 90_000;
const REMOTE_POLL = 15_000;
const RESTART_BEFORE_PREVIOUS = 3_000;
const MOST_URIS = 500;

export type Now = {
  uri: string;
  title: string;
  byline: string;
  artists: ArtistRef[];
  albumId: string | null;
  showId: string | null;
  art: string | null;
  artSmall: string | null;
  duration: number;
  playing: boolean;
  loading: boolean;
  episode: boolean;
  /** what it plays on, when that is not this phone. */
  device: string | null;
  controllable: boolean;
};

/** where the song was at a moment; a playing one moves on from there. */
export type Position = { ms: number; at: number };

type Play = {
  context?: string;
  /** the page a plain list of songs comes from, so it can show it plays. */
  as?: string;
  uris?: string[];
  /** the row to start from. */
  from?: { uri?: string; index?: number };
  positionMs?: number;
  /** turn shuffle on and start anywhere. */
  shuffle?: boolean;
};

type State = {
  auth: Auth;
  user: User | null;
  player: LocalPlayback;
  now: Now | null;
  /** the playing song in full, once a page or Spotify has told of it. */
  song: Playable | Track | null;
  position: Position;
  /** the list the song comes from. */
  context: string | null;
  shuffle: boolean;
  repeat: Repeat;
  devices: Device[];
  receivers: Receiver[];
  /** the device music is on or will go to; null is this phone. */
  deviceId: string | null;
  volume: number;
};

type Last = { uri: string; context: string | null; ms: number; now: Now };
/** what was on when music last stopped, kept between runs. */
let last = recall<Last>('last-played');
const modes = recall<{ shuffle: boolean; repeat: Repeat }>('modes');

export const usePlayer = create<State>(() => ({
  auth: { status: 'starting' },
  user: null,
  player: { status: 'unavailable' },
  now: null,
  song: null,
  position: { ms: 0, at: 0 },
  context: null,
  shuffle: modes?.shuffle ?? false,
  repeat: modes?.repeat ?? 'off',
  devices: [],
  receivers: [],
  deviceId: null,
  volume: 100,
}));

const get = usePlayer.getState;

// ---- what is known, and how fresh it is.

let local: (LocalState & { at: number }) | null = null;
let remote: { state: PlaybackState; at: number } | null = null;
let selected: string | null = null;
/** a play waiting for this phone's player to come up. */
let queued: Play | null = null;
/** the plain list this phone is playing, for autoplay when it ends. */
let list: string[] | null = null;
/** the song sequence to ignore while a hand-over is on its way. */
let takingOver: number | null = null;

type Held<T> = { value: T; until: number };
let heldPlaying: Held<boolean> | null = null;
let heldPosition: Held<number> | null = null;
let heldContext: Held<string | null> | null = null;
let heldVolume: Held<number> | null = null;
/** the song a tap asked for, shown before anything reports it. */
let intent: Held<string> | null = null;
let modesSetAt = 0;

const hold = <T>(value: T, ms: number): Held<T> => ({ value, until: Date.now() + ms });
const held = <T>(h: Held<T> | null): h is Held<T> => h !== null && h.until > Date.now();

/** every song seen on a page, so a playing one can link to its album. */
const seen = new Map<string, Playable | Track>();
export function remember(items: Iterable<Playable | Track | null | undefined>) {
  for (const item of items) {
    // a long evening of browsing should not grow this for ever.
    if (seen.size > 5_000) seen.delete(seen.keys().next().value!);
    if (item?.uri) seen.set(item.uri, item);
  }
  // one of them may be the song that plays.
  if (get().now && !get().song) refresh();
}

const localId = () => {
  const { player } = get();
  return player.status === 'ready' ? player.deviceId : null;
};
const localActive = () => local !== null && local.track !== null && local.playback !== 'stopped';
const freshRemote = () => (remote && Date.now() - remote.at < REMOTE_FRESH ? remote : null);

type Target = 'here' | { device: string | null };

/** where an order goes: this phone, or the device that has the music. */
function target(): Target {
  const ready = localId() !== null;
  if (ready && localActive()) return 'here';
  if (selected && selected !== localId()) return { device: selected };
  const playing = freshRemote()?.state;
  if (playing && playing.device?.id !== localId() && (playing.is_playing || playing.item)) {
    return { device: playing.device?.id ?? null };
  }
  return ready ? 'here' : { device: null };
}

function describe(item: Playable | Track): Omit<Now, 'playing' | 'loading' | 'device' | 'controllable'> {
  const episode = isEpisode(item);
  return {
    uri: item.uri,
    title: item.name,
    byline: byline(item),
    artists: episode ? [] : item.artists,
    albumId: episode ? null : (item.album?.id ?? null),
    showId: episode ? (item.show?.id ?? null) : null,
    art: artOf(item, 640),
    artSmall: artOf(item, 120),
    duration: item.duration_ms,
    episode,
  };
}

function playingNow(): { now: Now; position: Position } | null {
  const waiting = held(intent) ? seen.get(intent.value) : undefined;
  if (waiting && waiting.uri !== local?.track?.uri) {
    const now = { ...describe(waiting), playing: true, loading: true, device: null, controllable: true };
    return { now, position: { ms: 0, at: Date.now() } };
  }
  if (local?.track && localActive() && takingOver === null) {
    const { track } = local;
    const item = seen.get(track.uri);
    const told = {
      uri: track.uri,
      title: track.title,
      byline: track.artists.join(', '),
      artists: track.artists.map((name) => ({ id: null, name, uri: null })),
      albumId: null,
      showId: null,
      art: track.artUrl,
      artSmall: track.artSmallUrl ?? track.artUrl,
      duration: track.durationMs,
      episode: track.isEpisode,
    };
    // the page a song was started from knows more than the engine says.
    const { artists, albumId, showId } = item ? describe(item) : told;
    return {
      now: {
        ...told,
        artists,
        albumId,
        showId,
        playing: held(heldPlaying) ? heldPlaying.value : local.playback !== 'paused',
        loading: local.playback === 'loading',
        device: null,
        controllable: true,
      },
      position: { ms: local.positionMs, at: local.at },
    };
  }
  const playing = freshRemote();
  if (!playing?.state.item) return null;
  const { item, device, is_playing, progress_ms } = playing.state;
  // a poll from before this phone stopped must not say it still plays.
  if (device?.id && device.id === localId()) return null;
  return {
    now: {
      ...describe(item),
      playing: held(heldPlaying) ? heldPlaying.value : is_playing,
      loading: false,
      device: device?.name ?? 'Another device',
      controllable: !device?.is_restricted,
    },
    position: held(heldPosition)
      ? { ms: heldPosition.value, at: heldPosition.until - SEEK_HOLD }
      : { ms: progress_ms ?? 0, at: playing.at },
  };
}

const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

/** works out what to show from what is known, and only says what changed. */
function refresh() {
  const before = get();
  const playing = playingNow();
  const to = target();
  const next: Partial<State> = {};

  // with nothing playing anywhere, the last song waits where it was left.
  const waiting = last && before.auth.status === 'connected' ? last.now : null;
  const now = playing?.now ?? (waiting && { ...waiting, playing: false, loading: false, device: null });
  const position = playing?.position ?? { ms: last?.ms ?? 0, at: 0 };
  if (!(now && before.now ? same(now, before.now) : now === before.now)) next.now = now;
  if (!same(position, before.position)) next.position = position;
  const song = (now && seen.get(now.uri)) ?? null;
  if (song !== before.song) next.song = song;

  const reported = freshRemote()?.state.context?.uri ?? null;
  // the engine never names the list it plays, so what was asked for stands.
  const context = localActive()
    ? (heldContext?.value ?? null)
    : held(heldContext)
      ? heldContext.value
      : (reported ?? (playing ? null : (last?.context ?? null)));
  if (context !== before.context) next.context = context;

  const deviceId = to === 'here' ? null : to.device;
  if (deviceId !== before.deviceId) next.deviceId = deviceId;
  const volume = held(heldVolume)
    ? heldVolume.value
    : to === 'here'
      ? 100
      : (freshRemote()?.state.device?.volume_percent ?? before.volume);
  if (volume !== before.volume) next.volume = volume;

  if (Object.keys(next).length) usePlayer.setState(next);
  // the last song waits until the player can be asked about it.
  if (now) learn(now);
  if (playing && !playing.now.loading) note(playing.now);
}

/** the position now, for whoever needs a number rather than a moving line. */
export function positionNow() {
  const { now, position } = get();
  if (!now?.playing || now.loading) return position.ms;
  return Math.min(now.duration, position.ms + Date.now() - position.at);
}

/** a song from another device, a radio or the last time has no page behind it, so its album
 *  and its artists are asked for. */
let asked = '';
function learn(now: Now) {
  if (now.episode || seen.has(now.uri)) return;
  if (asked === now.uri) return;
  asked = now.uri;
  ask('Track', { id: idOf(now.uri) }).then(
    (track) => {
      // relinked songs answer under another name.
      seen.set(now.uri, track);
      refresh();
    },
    () => {},
  );
}

let noted = 0;
function note(now: Now, force = false) {
  if (!force && last?.uri === now.uri && Date.now() - noted < 5_000) return;
  noted = Date.now();
  last = { uri: now.uri, context: get().context, ms: positionNow(), now };
  keep('last-played', last);
}

function rememberModes() {
  modesSetAt = Date.now();
  const { shuffle, repeat } = get();
  keep('modes', { shuffle, repeat });
}

// ---- asking for things.

const REFUSED: Record<RemoteAction, string> = {
  Play: "Couldn't start playback",
  Pause: "Couldn't pause",
  Next: "Couldn't skip",
  Previous: "Couldn't go back",
  Seek: "Couldn't seek",
  Volume: "Couldn't change the volume",
  Shuffle: "Couldn't change shuffle",
  Repeat: "Couldn't change repeat",
};

type Extra = { position_ms?: number; percent?: number; flag?: boolean; repeat?: string; play?: PlayRequest };
async function command(action: RemoteAction, device: string | null, extra: Extra = {}) {
  try {
    await ask('Remote', {
      action,
      device_id: device,
      play: null,
      position_ms: 0,
      percent: 0,
      flag: false,
      repeat: '',
      ...extra,
    });
    pollSoon(1_200);
  } catch (error) {
    heldPlaying = heldPosition = heldVolume = intent = null;
    say(`${REFUSED[action]}. ${(error as Error).message}`);
    pollSoon();
  }
}

export function play(request: Play) {
  const { user, repeat } = get();
  if (user?.product && user.product !== 'premium') return say('Playing music needs Spotify Premium');

  const next = { ...request };
  if (next.uris) {
    // Spotify balks at gigantic lists: keep five hundred from the start on.
    const index = next.from?.index ?? 0;
    if (next.uris.length > MOST_URIS) {
      const start = Math.min(index, next.uris.length - 1);
      next.uris = next.uris.slice(start, start + MOST_URIS);
      next.from = { index: 0 };
    }
    if (next.shuffle) next.from = { index: Math.floor(Math.random() * next.uris.length) };
  }
  if (next.shuffle) {
    usePlayer.setState({ shuffle: true });
    rememberModes();
  }
  if (repeat === 'track') setRepeat('context');

  const first = next.from?.uri ?? next.uris?.[next.from?.index ?? 0];
  intent = first ? hold(first, PLAY_HOLD) : null;
  heldPlaying = hold(true, PLAY_HOLD);
  heldContext = hold(next.context ?? next.as ?? null, CONTEXT_HOLD);
  start(next);
  refresh();
}

function start(request: Play) {
  const { shuffle, repeat, player } = get();
  let to = target();
  // the device playing elsewhere has no address to send this to.
  if (to !== 'here' && !to.device && localId()) to = 'here';

  if (to === 'here' ? !local?.connected : !to.device) {
    // it belongs on this phone, whose player is not up yet: it plays the
    // moment that is.
    queued = request;
    if (to !== 'here' && player.status !== 'connecting') send({ do: 'startPlayback' });
    return;
  }
  queued = null;
  const { context, uris = [], from, positionMs = 0 } = request;
  if (to === 'here') {
    const single = !context && uris.length === 1 && uris[0]!.includes(':track:');
    list = context || single ? null : uris;
    send({
      do: 'load',
      spec: single
        ? { contextUri: uris[0], positionMs, play: true, repeat }
        : {
            contextUri: context ?? null,
            uris,
            offsetUri: from?.uri ?? null,
            offsetIndex: from?.index ?? null,
            positionMs,
            play: true,
            shuffle: shuffle || null,
            repeat,
          },
    });
    return;
  }
  const play: PlayRequest = {
    context_uri: context ?? null,
    uris,
    offset_uri: from?.uri ?? null,
    offset_position: from?.index ?? null,
    position_ms: positionMs,
  };
  if (request.shuffle) {
    ask('ShufflePlay', { device_id: to.device, play }).then(
      () => pollSoon(1_200),
      (error: Error) => {
        intent = heldPlaying = null;
        say(`${REFUSED.Play}. ${error.message}`);
        pollSoon();
      },
    );
  } else void command('Play', to.device, { play });
}

/** plays what was on when music last stopped. */
function resume({ uri, context, ms: positionMs }: Last) {
  const list = context?.startsWith('spotify:') ? context : null;
  play(list ? { context: list, from: { uri }, positionMs } : { uris: [uri], positionMs });
}

export function toggle() {
  const { now } = get();
  const to = target();
  const playing = freshRemote()?.state;
  if (to === 'here' ? localActive() : playing?.item) {
    const was = now?.playing ?? false;
    // the place is pinned, so a pause does not jump back to the last report.
    if (was) {
      const ms = positionNow();
      if (local && to === 'here') local = { ...local, positionMs: ms, at: Date.now() };
      else heldPosition = hold(ms, SEEK_HOLD);
    } else if (local && to === 'here') local.at = Date.now();
    heldPlaying = hold(!was, PLAY_HOLD);
    if (to === 'here') send({ do: 'toggle' });
    else void command(was ? 'Pause' : 'Play', to.device);
    return refresh();
  }
  if (last) resume(last);
  else say('Pick something to play');
}

export function next() {
  if (get().repeat === 'track') setRepeat('context');
  const to = target();
  if (to === 'here') send({ do: 'next' });
  else void command('Next', to.device);
}

export function previous() {
  // early in a song this steps back; later it starts the song again, and
  // that is not leaving it.
  if (positionNow() > RESTART_BEFORE_PREVIOUS) return seek(0);
  if (get().repeat === 'track') setRepeat('context');
  const to = target();
  if (to === 'here') send({ do: 'previous' });
  else void command('Previous', to.device);
}

export function seek(ms: number) {
  const to = target();
  const position_ms = Math.max(0, Math.round(ms));
  if (to === 'here') {
    if (!localActive()) {
      // nothing plays yet: the song will start from here.
      if (last) last.ms = position_ms;
      return refresh();
    }
    if (local) local = { ...local, positionMs: position_ms, at: Date.now() };
    send({ do: 'seek', ms: position_ms });
  } else {
    heldPosition = hold(position_ms, SEEK_HOLD);
    void command('Seek', to.device, { position_ms });
  }
  refresh();
}

export function setShuffle(on: boolean) {
  usePlayer.setState({ shuffle: on });
  rememberModes();
  const to = target();
  if (to === 'here') send({ do: 'shuffle', on });
  else if (freshRemote()) void command('Shuffle', to.device, { flag: on });
}

export function setRepeat(mode: Repeat) {
  usePlayer.setState({ repeat: mode });
  rememberModes();
  const to = target();
  if (to === 'here') send({ do: 'repeat', mode });
  else if (freshRemote()) void command('Repeat', to.device, { repeat: mode });
}

/** the level of another device; this phone's own is on its buttons. */
export function setVolume(percent: number) {
  const to = target();
  if (to === 'here') return;
  heldVolume = hold(percent, SEEK_HOLD);
  refresh();
  void command('Volume', to.device, { percent });
}

export async function transfer(id: string | null) {
  if (id === null || id === localId()) {
    selected = null;
    if (!localId()) {
      send({ do: 'startPlayback' });
      say('Getting this phone ready');
    } else if (!localActive()) {
      // Connect hands over the whole session, queue included.
      takingOver = local?.trackSequence ?? 0;
      intent = heldPlaying = null;
      list = queued = null;
      send({ do: 'takeOver' });
      setTimeout(() => {
        takingOver = null;
        refresh();
      }, 8_000);
    }
    refresh();
    return pollSoon(1_200);
  }
  selected = id;
  if (queued && !localId()) {
    const waiting = queued;
    queued = null;
    start(waiting);
    return refresh();
  }
  const playing = get().now?.playing ?? false;
  refresh();
  try {
    await ask('Transfer', { device_id: id, play: playing });
  } catch (error) {
    if (selected === id) selected = null;
    say(`Couldn't switch device. ${(error as Error).message}`);
  }
  pollSoon(1_200);
}

export async function addToQueue(item: { uri: string; name: string }) {
  const to = target();
  try {
    await ask('AddToQueue', {
      uri: item.uri,
      device_id: to === 'here' ? localId() : to.device,
      label: item.name,
    });
    say(`${item.name} is up next`);
  } catch (error) {
    say(`Couldn't add it to the queue. ${(error as Error).message}`);
  }
}

export async function findDevices() {
  send({ do: 'findReceivers' });
  try {
    usePlayer.setState({ devices: await ask('Devices') });
  } catch {
    // the list keeps what it had.
  }
}

// ---- hearing about things.

let polling: ReturnType<typeof setTimeout> | undefined;
let pollAt = 0;
let polls = 0;

async function poll() {
  polling = undefined;
  if (get().auth.status !== 'connected') return;
  const mine = ++polls;
  try {
    const state = await ask('PlaybackState', { seq: 0 });
    // an older poll that finishes late describes the past.
    if (mine === polls) {
      remote = state && { state, at: Date.now() };
      if (state?.item) remember([state.item]);
      // the music moved again by itself, so the choice made here is spent.
      if (state?.is_playing && state.device?.id && state.device.id === selected) selected = null;
      if (state && !localActive() && Date.now() - modesSetAt > 5_000) {
        const { shuffle, repeat } = get();
        const mode = state.repeat_state as Repeat;
        if (state.shuffle_state !== shuffle || mode !== repeat) {
          usePlayer.setState({ shuffle: state.shuffle_state, repeat: mode });
        }
      }
      refresh();
    }
  } catch (error) {
    // Spotify asked for quiet, so the next look waits longer.
    if (error instanceof AskError && error.status === 429) return pollSoon(60_000);
  }
  pollSoon(REMOTE_POLL);
}

/** asks soon, or sooner if something was already going to. */
function pollSoon(ms = 0) {
  const at = Date.now() + ms;
  if (polling && pollAt <= at) return;
  clearTimeout(polling);
  if (AppState.currentState === 'background') return;
  pollAt = at;
  polling = setTimeout(poll, ms);
}

let refusals: number[] = [];
let reconnectedAt = 0;

/** one song that won't play is Spotify's catalogue; three in a row is its
 *  audio service, and a fresh session cures that. */
function refusal() {
  const now = Date.now();
  refusals = [...refusals.filter((at) => now - at < 20_000), now];
  if (refusals.length < 3 || now - reconnectedAt < 60_000) return;
  refusals = [];
  reconnectedAt = now;
  send({ do: 'reconnect' });
  say("Spotify's audio service faltered. Reconnecting");
}

function hearLocal(state: LocalState) {
  const before = local;
  const beforeMs = before
    ? before.positionMs + (before.playback === 'playing' ? Date.now() - before.at : 0)
    : 0;
  local = { ...state, at: Date.now() };
  if (takingOver !== null && state.trackSequence !== takingOver) takingOver = null;
  if (state.playback !== before?.playback) heldPlaying = null;
  if (state.track?.uri !== before?.track?.uri && state.track?.uri === intent?.value) intent = null;
  if (
    Date.now() - modesSetAt > 5_000 &&
    state.track &&
    (state.shuffle !== get().shuffle || state.repeat !== get().repeat)
  ) {
    usePlayer.setState({ shuffle: state.shuffle, repeat: state.repeat });
  }
  if (state.error && state.error !== before?.error) {
    intent = null;
    say(state.error);
    if (state.error.startsWith("This item isn't available")) refusal();
  }
  // a plain list that played to its end goes on with something like it.
  const ended = before?.track;
  if (
    useSettings.getState().autoplay &&
    state.connected &&
    state.playback === 'stopped' &&
    before?.playback === 'playing' &&
    ended &&
    list?.at(-1) === ended.uri &&
    beforeMs + 3_000 >= ended.durationMs
  ) {
    list = null;
    send({ do: 'load', spec: { contextUri: ended.uri, play: true, autoplay: true } });
  }
  if (state.connected && !before?.connected && queued) {
    const waiting = queued;
    queued = null;
    heldPlaying = hold(true, PLAY_HOLD);
    start(waiting);
  }
  refresh();
}

let begun = false;
/** listens for the engine's news. called once, before the engine starts. */
export function beginPlayback() {
  if (begun) return;
  begun = true;
  on('auth', ({ event: _, ...auth }) => {
    usePlayer.setState({ auth: auth as Auth });
    if (auth.status === 'connected') pollSoon();
    if (auth.status === 'signedOut') {
      local = remote = queued = null;
      selected = list = null;
      last = null;
      keep('last-played', null);
      usePlayer.setState({ user: null, now: null, context: null, devices: [], deviceId: null });
    } else refresh();
  });
  on('me', ({ user }) => usePlayer.setState({ user }));
  on('playback', ({ event: _, ...player }) => {
    usePlayer.setState({ player: player as LocalPlayback });
    if (player.status === 'failed' && queued) {
      queued = intent = heldPlaying = null;
      say(player.message);
    }
    refresh();
  });
  on('local', ({ event: _, ...state }) => hearLocal(state));
  on('remoteChanged', () => pollSoon(1_000));
  on('remoteVolume', ({ volume }) => {
    const device = remote?.state.device;
    if (device) device.volume_percent = Math.round((volume / 65535) * 100);
    refresh();
  });
  on('receivers', ({ receivers }) => usePlayer.setState({ receivers }));
  on('receiverActivated', ({ name, error }) => {
    if (error) return say(`Couldn't reach ${name}. ${error}`);
    say(`${name} is ready`);
    void findDevices();
  });
  on('error', ({ message }) => say(message));
  AppState.addEventListener('change', (state) => {
    if (state === 'active') pollSoon();
    else {
      clearTimeout(polling);
      polling = undefined;
      const { now } = get();
      if (now) note(now, true);
    }
  });
  // what was held is let go of when its time is up, even in silence.
  setInterval(() => {
    if (AppState.currentState === 'active' && (heldPlaying || intent || heldPosition)) {
      if (!held(heldPlaying)) heldPlaying = null;
      if (!held(intent)) intent = null;
      if (!held(heldPosition)) heldPosition = null;
      refresh();
    }
  }, 1_000);
}

/** whether this song or list is what plays: null when it isn't, else whether
 *  it sounds. */
export const useHolds = (uri: string) =>
  usePlayer((s) => (s.now?.uri === uri || s.context === uri ? (s.now?.playing ?? null) : null));
