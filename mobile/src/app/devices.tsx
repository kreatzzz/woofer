import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { send } from '@/engine';
import type { Device, Receiver } from '@/engine/types';
import { leaveSheet } from '@/nav';
import { findDevices, setVolume, transfer, usePlayer } from '@/playback/store';
import { say } from '@/ui/toast';
import { tick } from '@/lib/haptics';
import { Icon, type IconName } from '@/ui/icon';
import { IconButton } from '@/ui/press';
import { MenuRow, Sounding } from '@/ui/row';
import { Sheet } from '@/ui/sheet';
import { useTone } from '@/ui/tone';
import { Track } from '@/ui/track';

const ICONS: Record<string, IconName> = {
  computer: 'laptop',
  smartphone: 'smartphone',
  tablet: 'tablet',
  tv: 'tv',
  automobile: 'car',
  smartwatch: 'watch',
};

export default function DevicesSheet() {
  const devices = usePlayer((s) => s.devices);
  const receivers = usePlayer((s) => s.receivers);
  const chosen = usePlayer((s) => s.deviceId);
  const here = usePlayer((s) => (s.player.status === 'ready' ? s.player.deviceId : null));
  const status = usePlayer((s) => s.player.status);
  useEffect(() => void findDevices(), []);

  const others = devices.filter((device) => device.id && device.id !== here);
  // a speaker nobody has played to yet is on the network but not on the list.
  const asleep = receivers.filter((r) => !devices.some((d) => d.name === r.name));

  const choose = (id: string | null) => {
    void transfer(id);
    leaveSheet();
  };
  const wake = (receiver: Receiver) => {
    send({ do: 'activateReceiver', receiver });
    say(`Waking ${receiver.name}`);
  };

  return (
    <Sheet
      title="Play on"
      end={<IconButton icon="refresh-cw" label="Look again" onPress={() => void findDevices()} size={20} />}
    >
      <View style={{ paddingBottom: 6 }}>
        {chosen === null ? null : <Volume />}
        <Place
          icon="smartphone"
          label="This phone"
          sub={status === 'connecting' || status === 'authorizing' ? 'Getting ready' : undefined}
          chosen={chosen === null}
          onPress={() => choose(null)}
        />
        {others.map((device: Device) => (
          <Place
            key={device.id}
            icon={ICONS[device.type.toLowerCase()] ?? 'speaker'}
            label={device.name}
            chosen={chosen === device.id}
            onPress={() => choose(device.id)}
          />
        ))}
        {asleep.map((receiver) => (
          <MenuRow
            key={receiver.address}
            icon="speaker"
            label={receiver.name}
            sub="On your network"
            onPress={() => wake(receiver)}
          />
        ))}
      </View>
    </Sheet>
  );
}

/** how loud another device is. this phone has buttons for its own. */
function Volume() {
  const tone = useTone();
  const window = useWindowDimensions();
  const volume = usePlayer((s) => s.volume);
  const share = useSharedValue(volume / 100);
  useEffect(() => share.set(volume / 100), [volume, share]);
  const step = (by: number) => setVolume(Math.min(100, Math.max(0, volume + by)));
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Volume"
      accessibilityValue={{ min: 0, max: 100, now: volume }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 10 : -10)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 6 }}
    >
      <Icon name="volume-2" size={21} color={tone.secondary} />
      <Track
        width={Math.min(window.width, 520) - 95}
        share={share}
        onSettle={(at) => {
          tick();
          setVolume(Math.round(at * 100));
        }}
      />
    </View>
  );
}

/** a place music can play. where it is now is lit, and moves while it sounds. */
function Place({
  chosen,
  ...row
}: { chosen: boolean } & Pick<Parameters<typeof MenuRow>[0], 'icon' | 'label' | 'sub' | 'onPress'>) {
  const tone = useTone();
  const playing = usePlayer((s) => !!s.now?.playing);
  return (
    <MenuRow
      {...row}
      color={chosen ? tone.accent : undefined}
      end={chosen ? <Sounding playing={playing} color={tone.accent} /> : null}
    />
  );
}
