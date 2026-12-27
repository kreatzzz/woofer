import { type ReactNode, useState } from 'react';
import { TextInput, View } from 'react-native';
import { plain } from '@/lib/words';
import { addTo, createPlaylist, updatePlaylist, urisOf } from '@/library/playlists';
import { goTo, leaveSheet, useNav } from '@/nav';
import { Button } from '@/ui/button';
import { Sheet } from '@/ui/sheet';
import { Switch } from '@/ui/switch';
import { Text } from '@/ui/text';
import { say } from '@/ui/toast';
import { useTone } from '@/ui/tone';

/** starts a playlist, or edits the one its menu was open on. a song waiting
 *  to be put somewhere goes into the new one. */
export default function PlaylistForm() {
  const thing = useNav((s) => s.thing);
  const editing = thing?.kind === 'playlist' ? thing.item : null;
  const [name, setName] = useState(editing?.name ?? '');
  const [about, setAbout] = useState(plain(editing?.description ?? ''));
  const [shown, setShown] = useState(editing?.public ?? false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      if (editing) {
        await updatePlaylist(editing.id, { name: name.trim(), description: about.trim(), public: shown });
        return leaveSheet(() => say('Saved'));
      }
      const list = await createPlaylist(name.trim(), about.trim(), shown);
      if (thing) await addTo(list, await urisOf(thing));
      leaveSheet(() => goTo(list.uri));
    } catch (error) {
      setBusy(false);
      // said here, because the sheet covers where toasts stand.
      setTrouble((error as Error).message);
    }
  };
  const [trouble, setTrouble] = useState('');

  return (
    <Sheet title={editing ? 'Edit playlist' : 'New playlist'}>
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Field label="Name" value={name} onChange={setName} autoFocus={!editing} limit={100} />
        <Field label="What it's for" value={about} onChange={setAbout} limit={300} />
        <Setting label="On your profile" sub="Anyone who looks can see it">
          <Switch label="On your profile" on={shown} onChange={setShown} />
        </Setting>
        {trouble ? <Text ink="secondary">{trouble}</Text> : null}
        <Button
          main
          label={editing ? 'Save' : 'Create'}
          busy={busy}
          disabled={!name.trim()}
          onPress={() => void save()}
          style={{ marginTop: 6 }}
        />
      </View>
    </Sheet>
  );
}

function Setting({ label, sub, children }: { label: string; sub: string; children: ReactNode }) {
  return (
    <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text kind="row">{label}</Text>
        <Text kind="meta" ink="secondary">
          {sub}
        </Text>
      </View>
      {children}
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  limit,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  limit: number;
  autoFocus?: boolean;
}) {
  const tone = useTone();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={label}
      placeholderTextColor={tone.dim}
      accessibilityLabel={label}
      autoFocus={autoFocus}
      maxLength={limit}
      selectionColor={tone.accent}
      cursorColor={tone.accent}
      style={{
        minHeight: 54,
        paddingHorizontal: 18,
        borderRadius: 18,
        fontFamily: 'Figtree-Medium',
        fontSize: 17,
        color: tone.text,
        backgroundColor: tone.surface,
        outlineWidth: 0,
      }}
    />
  );
}
