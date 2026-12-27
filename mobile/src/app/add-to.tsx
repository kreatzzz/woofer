import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Playlist } from '@/engine/types';
import { counted, pick, sizeOf } from '@/lib/words';
import { addTo, urisOf } from '@/library/playlists';
import { usePlaylists } from '@/library/queries';
import { leaveSheet, openSheet, useNav } from '@/nav';
import { usePlayer } from '@/playback/store';
import { Waiting } from '@/ui/page';
import { MenuRow, ThingRow } from '@/ui/row';
import { Sheet } from '@/ui/sheet';
import { say } from '@/ui/toast';

export default function AddToSheet() {
  const thing = useNav((s) => s.thing);
  const me = usePlayer((s) => s.user?.id);
  const lists = usePlaylists();
  const { bottom } = useSafeAreaInsets();
  const editable = lists.rows.filter((list) => list.owner.id === me || list.collaborative);
  if (!thing) return null;

  const add = (list: Playlist) =>
    leaveSheet(async () => {
      try {
        await addTo(list, await urisOf(thing));
      } catch (error) {
        say(`Couldn't add to ${list.name}. ${(error as Error).message}`);
      }
    });

  return (
    <Sheet title="Add to a playlist" fill>
      <FlashList
        data={editable}
        keyExtractor={(list) => list.id}
        onEndReached={lists.more}
        contentContainerStyle={{ paddingBottom: bottom + 20 }}
        ListHeaderComponent={
          <MenuRow
            icon="plus"
            label="New playlist"
            onPress={() => leaveSheet(() => openSheet('/playlist-form'))}
          />
        }
        ListEmptyComponent={
          <Waiting of={lists} empty={{ title: 'No playlists of yours yet' }} />
        }
        renderItem={({ item: list }) => (
          <ThingRow
            url={pick(list.images, 120)}
            seed={list.uri}
            size={50}
            title={list.name}
            sub={counted(sizeOf(list) ?? 0, 'song')}
            onPress={() => add(list)}
          />
        )}
      />
    </Sheet>
  );
}
