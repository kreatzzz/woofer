import { useEffect } from 'react';
import { View } from 'react-native';
import { send } from '@/engine';
import type { Device, Receiver } from '@/engine/types';
import { leaveSheet } from '@/nav';
import { findDevices, transfer, usePlayer } from '@/playback/store';
import { say } from '@/ui/toast';
import type { IconName } from '@/ui/icon';
import { IconButton } from '@/ui/press';
import { MenuRow, Sounding } from '@/ui/row';
import { Sheet } from '@/ui/sheet';
import { useTone } from '@/ui/tone';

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
