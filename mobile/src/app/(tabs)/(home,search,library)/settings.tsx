import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { type ReactNode, useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, TextInput, View } from 'react-native';
import { on, send } from '@/engine';
import { pick } from '@/lib/words';
import { usePlayer } from '@/playback/store';
import { change, useSettings } from '@/settings';
import { Art } from '@/ui/art';
import { Button } from '@/ui/button';
import { Chips } from '@/ui/chips';
import { Ground, PageTitle, Under, useDockSpace } from '@/ui/page';
import { GUTTER, MenuRow } from '@/ui/row';
import { Switch } from '@/ui/switch';
import { Text } from '@/ui/text';
import { say } from '@/ui/toast';
import { usePlayingPalette, useTone } from '@/ui/tone';

const THEMES = [
  { value: 'system', label: 'Like the phone' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
] as const;
const QUALITIES = [
  { value: '96', label: 'Data saver' },
  { value: '160', label: 'Good' },
  { value: '320', label: 'Best' },
] as const;
const CACHES = [
  { value: '0', label: 'None' },
  { value: '512', label: '512 MB' },
  { value: '2048', label: '2 GB' },
  { value: '8192', label: '8 GB' },
] as const;
const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'pt', label: 'Português' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'zh-CN', label: '中文' },
] as const;
const PLANS: Record<string, string> = { premium: 'Premium', free: 'Free', open: 'Free' };

export default function SettingsPage() {
  const palette = usePlayingPalette('quiet');
  const space = useDockSpace();
  const settings = useSettings();
  const user = usePlayer((s) => s.user);

  useEffect(
    () =>
      on('cacheCleared', ({ bytes }) => say(`Freed ${Math.max(0, Math.round(bytes / 1_000_000))} MB`)),
    [],
  );

  const signOut = () => {
    const really = () => send({ do: 'signOut' });
    if (Platform.OS === 'web') return really();
    Alert.alert('Sign out?', 'Music stops on this phone, and your library stays with Spotify.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: really },
    ]);
  };

  return (
    <Ground palette={palette}>
      <View style={{ zIndex: 1 }}>
        <PageTitle title="Settings" back />
        <Under />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingBottom: space + 12, paddingTop: 16 }}
      >
        <View style={{ paddingHorizontal: GUTTER, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Art url={pick(user?.images, 120)} seed={user?.id ?? 'you'} size={56} round />
          <View style={{ flex: 1 }}>
            <Text kind="name">{user?.display_name ?? user?.id ?? 'You'}</Text>
            <Text kind="meta" ink="secondary">
              Spotify {PLANS[user?.product ?? ''] ?? ''}
            </Text>
          </View>
          <Button label="Sign out" onPress={signOut} style={{ minHeight: 42, paddingVertical: 8 }} />
        </View>

        <Group title="Looks">
          <Choice label="Theme" sub="Colour always comes from the record that's playing.">
            <Chips
              inset={GUTTER}
              options={THEMES}
              chosen={settings.theme}
              onChoose={(theme) => change({ theme })}
            />
          </Choice>
          <Toggle
            label="Haptics"
            sub="A small tap when something catches"
            on={settings.haptics}
            onChange={(haptics) => change({ haptics })}
          />
        </Group>

        <Group title="Sound">
          <Choice label="Quality" sub="Best is 320 kbps, about 2.4 MB a minute.">
            <Chips
              options={QUALITIES}
              chosen={String(settings.bitrate) as '96' | '160' | '320'}
              onChoose={(value) => change({ bitrate: Number(value) as 96 | 160 | 320 })}
            />
          </Choice>
          <Toggle
            label="Even loudness"
            sub="Quiet and loud records play at one level"
            on={settings.normalisation}
            onChange={(normalisation) => change({ normalisation })}
          />
          <Toggle
            label="No gaps"
            sub="Songs that run together stay together"
            on={settings.gapless}
            onChange={(gapless) => change({ gapless })}
          />
          <Toggle
            label="Keep playing"
            sub="When a list ends, go on with something like it"
            on={settings.autoplay}
            onChange={(autoplay) => change({ autoplay })}
          />
        </Group>

        <Group title="Lyrics">
          <Choice label="Translate into">
            <Chips
              options={LANGUAGES}
              chosen={settings.language as (typeof LANGUAGES)[number]['value']}
              onChoose={(language) => change({ language })}
            />
          </Choice>
        </Group>

        <Group title="This phone">
          <DeviceName />
          <Choice label="Keep songs" sub="Played songs stay on the phone, so hearing them again costs no data.">
            <Chips
              options={CACHES}
              chosen={String(settings.cacheMb) as '0'}
              onChoose={(value) => change({ cacheMb: Number(value) })}
            />
          </Choice>
          <MenuRow icon="refresh-cw" label="Clear kept songs" onPress={() => send({ do: 'clearCache' })} />
        </Group>

        <Group title="Woofer">
          <MenuRow
            icon="globe"
            label="usewoofer.com"
            onPress={() => void WebBrowser.openBrowserAsync('https://www.usewoofer.com')}
          />
          <MenuRow
            icon="info"
            label={`Version ${Constants.expoConfig?.version ?? ''}`}
            sub="Free and open. Not made by Spotify."
            onPress={() => void WebBrowser.openBrowserAsync('https://github.com/kreatzzz/woofer')}
          />
        </Group>
      </ScrollView>
    </Ground>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 34, gap: 8 }}>
      <Text kind="section" accessibilityRole="header" style={{ paddingHorizontal: GUTTER }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Choice({ label, sub, children }: { label: string; sub?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10, paddingVertical: 6 }}>
      <View style={{ paddingHorizontal: GUTTER }}>
        <Text kind="row">{label}</Text>
        {sub ? (
          <Text kind="meta" ink="secondary">
            {sub}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Toggle({
  label,
  sub,
  on,
  onChange,
}: {
  label: string;
  sub: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <View
      style={{ minHeight: 60, paddingHorizontal: GUTTER, flexDirection: 'row', alignItems: 'center', gap: 16 }}
    >
      <View style={{ flex: 1 }}>
        <Text kind="row">{label}</Text>
        <Text kind="meta" ink="secondary">
          {sub}
        </Text>
      </View>
      <Switch label={label} on={on} onChange={onChange} />
    </View>
  );
}

/** the engine restarts to take a new name, so it waits for the last letter. */
function DeviceName() {
  const tone = useTone();
  const saved = useSettings((s) => s.deviceName);
  const [name, setName] = useState(saved);
  const commit = () => {
    const next = name.trim() || saved;
    setName(next);
    if (next !== saved) change({ deviceName: next });
  };
  return (
    <Choice label="Name" sub="What your other devices call this phone">
      <TextInput
        value={name}
        onChangeText={setName}
        onBlur={commit}
        onSubmitEditing={commit}
        maxLength={40}
        returnKeyType="done"
        accessibilityLabel="This phone's name"
        selectionColor={tone.accent}
        cursorColor={tone.accent}
        style={{
          minHeight: 50,
          marginHorizontal: GUTTER,
          paddingHorizontal: 18,
          borderRadius: 18,
          fontFamily: 'Figtree-Medium',
          fontSize: 16,
          color: tone.text,
          backgroundColor: tone.surface,
          outlineWidth: 0,
        }}
      />
    </Choice>
  );
}
