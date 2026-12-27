import { Share, View } from 'react-native';
import { artOf, byline, idOf, isEpisode, kindOf, names, ownerOf, pick, type Thing } from '@/lib/words';
import { removeFrom } from '@/library/playlists';
import { setSaved, useSaved } from '@/library/saved';
import { goTo, leaveSheet, openSheet, useNav } from '@/nav';
import { addToQueue, play, usePlayer } from '@/playback/store';
import { Art } from '@/ui/art';
import { MenuRow } from '@/ui/row';
import { Sheet } from '@/ui/sheet';
import { Line } from '@/ui/text';
import { say } from '@/ui/toast';
import { useThingPalette } from '@/ui/tone';

const facts = (thing: Thing) => {
  switch (thing.kind) {
    case 'track':
      return { art: artOf(thing.item, 120), sub: byline(thing.item) };
    case 'album':
      return { art: pick(thing.item.images, 120), sub: names(thing.item.artists) };
    case 'playlist':
      return { art: pick(thing.item.images, 120), sub: ownerOf(thing.item) };
    case 'artist':
      return { art: pick(thing.item.images, 120), sub: 'Artist' };
    case 'show':
      return { art: pick(thing.item.images, 120), sub: thing.item.publisher };
  }
};

export default function MenuSheet() {
  const thing = useNav((s) => s.thing);
  return thing ? <Menu thing={thing} /> : null;
}

function Menu({ thing }: { thing: Thing }) {
  const { item, kind } = thing;
  const within = useNav((s) => s.within);
  const me = usePlayer((s) => s.user?.id);
  const saved = useSaved(item.uri);
  const { art, sub } = facts(thing);
  // over the full player, which is dark in either theme, menus are too.
  const stage = useNav((s) => s.stage);
  const palette = useThingPalette(art, item.uri, 'raised', stage ? true : undefined);
  const mine = kind === 'playlist' && item.owner.id === me;
  const episode = kind === 'track' && isEpisode(item) ? item : null;
  const song = kind === 'track' && !isEpisode(item) ? item : null;
  const artists = kind === 'album' ? thing.item.artists : (song?.artists ?? []);
  const local = item.uri.startsWith('spotify:local');

  const share = () =>
    leaveSheet(() => {
      const url = `https://open.spotify.com/${kindOf(item.uri)}/${idOf(item.uri)}`;
      // iPhone takes a link as a link; Android only takes words.
      Share.share({ url, message: url }).catch(() => say("Couldn't share that"));
    });

  return (
    <Sheet palette={palette}>
      <View
        style={{ padding: 20, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 14 }}
      >
        <Art url={art} seed={item.uri} size={58} round={kind === 'artist'} radius={13} />
        <View style={{ flex: 1, gap: 2 }}>
          <Line kind="name" style={{ fontSize: 18, lineHeight: 23 }}>
            {item.name}
          </Line>
          <Line kind="meta" ink="secondary">
            {sub}
          </Line>
        </View>
      </View>

      {kind === 'track' ? (
        <>
          <MenuRow icon="list-end" label="Play next" onPress={() => leaveSheet(() => void addToQueue(item))} />
          {local ? null : (
            <MenuRow icon="plus" label="Add to a playlist" onPress={() => leaveSheet(() => openSheet('/add-to'))} />
          )}
        </>
      ) : (
        <MenuRow
          icon="shuffle"
          label={kind === 'artist' ? 'Shuffle their songs' : 'Shuffle'}
          onPress={() => leaveSheet(() => play({ context: item.uri, shuffle: true }))}
        />
      )}
      {kind === 'album' ? (
        <MenuRow
          icon="plus"
          label="Add to a playlist"
          onPress={() => leaveSheet(() => openSheet('/add-to'))}
        />
      ) : null}
      {mine || local ? null : (
        <MenuRow
          icon={saved ? 'heart-filled' : 'heart'}
          color={saved ? palette.accent : undefined}
          label={
            kind === 'artist'
              ? saved
                ? 'Unfollow'
                : 'Follow'
              : saved
                ? 'Remove from your library'
                : 'Add to your library'
          }
          onPress={() => leaveSheet(() => void setSaved(item.uri, !saved))}
        />
      )}
      {mine ? (
        <MenuRow
          icon="pencil"
          label="Edit details"
          onPress={() => leaveSheet(() => openSheet('/playlist-form'))}
        />
      ) : null}
      {song?.album?.uri ? (
        <MenuRow
          icon="music"
          label="Go to the album"
          sub={song.album.name}
          onPress={() => leaveSheet(() => goTo(song.album!.uri))}
        />
      ) : null}
      {artists
        .filter((artist) => artist.uri)
        .slice(0, 3)
        .map((artist) => (
          <MenuRow
            key={artist.uri}
            icon="user"
            label={artists.length > 1 ? `Go to ${artist.name}` : 'Go to the artist'}
            sub={artists.length > 1 ? undefined : artist.name}
            onPress={() => leaveSheet(() => goTo(artist.uri!))}
          />
        ))}
      {episode?.show ? (
        <MenuRow
          icon="mic"
          label="Go to the podcast"
          sub={episode.show.name}
          onPress={() => leaveSheet(() => goTo(episode.show!.uri))}
        />
      ) : null}
      {local ? null : <MenuRow icon="external-link" label="Share" onPress={share} />}
      {within && kind === 'track' ? (
        <MenuRow
          icon="minus"
          label={`Remove from ${within.name}`}
          onPress={() => leaveSheet(() => void removeFrom(within, item))}
        />
      ) : null}
      {mine ? (
        <MenuRow
          icon="x"
          label="Delete this playlist"
          onPress={() => leaveSheet(() => void setSaved(item.uri, false))}
        />
      ) : null}
    </Sheet>
  );
}
