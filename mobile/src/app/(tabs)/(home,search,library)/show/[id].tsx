import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import type { Episode } from '@/engine/types';
import { day, length, pick, plain } from '@/lib/words';
import { useEpisodes, useShow } from '@/library/queries';
import { openMenu } from '@/nav';
import { play, toggle, useHolds } from '@/playback/store';
import { Icon } from '@/ui/icon';
import { Waiting } from '@/ui/page';
import { IconButton, Press } from '@/ui/press';
import { PlayActions, Room } from '@/ui/room';
import { GUTTER } from '@/ui/row';
import { SaveButton } from '@/ui/save';
import { Text } from '@/ui/text';
import { useTone } from '@/ui/tone';

export default function ShowPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uri = `spotify:show:${id}`;
  const query = useShow(id);
  const show = query.data;
  const episodes = useEpisodes(id);
  const [whole, setWhole] = useState(false);
  return (
    <Room
      art={pick(show?.images, 640)}
      accentFrom={pick(show?.images, 300)}
      seed={uri}
      title={show?.name ?? ''}
      details={
        show ? (
          <>
            <Text kind="name" ink="accent">
              {show.publisher}
            </Text>
            <Press depth={1} onPress={() => setWhole(!whole)} accessibilityLabel="About this podcast">
              <Text ink="secondary" numberOfLines={whole ? undefined : 3}>
                {plain(show.description)}
              </Text>
            </Press>
          </>
        ) : null
      }
      actions={
        show ? (
          <PlayActions uri={uri}>
            <SaveButton uri={uri} what="podcast" />
            <IconButton
              icon="ellipsis"
              label="More for this podcast"
              onPress={() => openMenu({ kind: 'show', item: show })}
            />
          </PlayActions>
        ) : null
      }
      rows={episodes.rows}
      more={episodes.more}
      keyOf={(episode) => episode.id}
      renderRow={({ item }) => (
        // an episode read from its podcast's page doesn't name the podcast.
        <EpisodeRow episode={show ? { ...item, show: item.show ?? show } : item} context={uri} />
      )}
      empty={<Waiting of={query.error ? query : episodes} empty={{ title: 'No episodes yet' }} />}
    />
  );
}

function EpisodeRow({ episode, context }: { episode: Episode; context: string }) {
  const tone = useTone();
  const holds = useHolds(episode.uri);
  const { fully_played: done, resume_position_ms: at } = episode.resume_point ?? {
    fully_played: false,
    resume_position_ms: 0,
  };
  const left = episode.duration_ms - at;
  const item = { type: 'episode' as const, ...episode };
  return (
    <Press
      depth={0.985}
      accessibilityLabel={episode.name}
      onPress={() =>
        holds !== null
          ? toggle()
          : play({ context, from: { uri: episode.uri }, positionMs: done ? 0 : at })
      }
      onLongPress={() => openMenu({ kind: 'track', item })}
      style={{ paddingLeft: GUTTER, paddingRight: 8, paddingVertical: 14, gap: 5 }}
    >
      <Text kind="small" ink="dim">
        {day(episode.release_date)}
      </Text>
      <Text kind="name" numberOfLines={2} ink={holds === null ? 'text' : 'accent'} style={{ paddingRight: 12 }}>
        {episode.name}
      </Text>
      <Text kind="meta" ink="secondary" numberOfLines={2} style={{ paddingRight: 12 }}>
        {plain(episode.description)}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
        <View
          style={{
            width: 34,
            height: 26,
            borderRadius: 13,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: tone.pressed,
          }}
        >
          <Icon name={done ? 'check' : holds ? 'pause-filled' : 'play-filled'} size={13} />
        </View>
        <Text kind="small" ink="secondary" style={{ flexGrow: at && !done ? 0 : 1 }}>
          {done ? 'Played' : at ? `${length(left)} left` : length(episode.duration_ms)}
        </Text>
        {at && !done ? (
          <View style={{ flex: 1, maxWidth: 90, height: 3, borderRadius: 2, backgroundColor: tone.outline }}>
            <View
              style={{
                width: `${(at / episode.duration_ms) * 100}%`,
                height: 3,
                borderRadius: 2,
                backgroundColor: tone.accent,
              }}
            />
          </View>
        ) : null}
        <View style={{ flex: at && !done ? 1 : 0 }} />
        <IconButton
          icon="ellipsis"
          label={`More for ${episode.name}`}
          color={tone.dim}
          onPress={() => openMenu({ kind: 'track', item })}
        />
      </View>
    </Press>
  );
}
