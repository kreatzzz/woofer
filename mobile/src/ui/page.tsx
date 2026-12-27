import { useIsFocused } from 'expo-router';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '@/nav';
import { usePlayer } from '@/playback/store';
import type { Palette } from '@/theme/color';
import { Melt } from './art';
import { Button } from './button';
import { GUTTER } from './row';
import { IconButton } from './press';
import { Text } from './text';
import { On, useDark, useTone } from './tone';

export const NAV = 54;
export const PLAYER = 64;

/** how much of the foot of a page the floating pills stand over. */
export function useDockSpace() {
  const { bottom } = useSafeAreaInsets();
  const player = usePlayer((s) => s.now !== null);
  return Math.max(bottom, 12) + NAV + (player ? PLAYER + 8 : 0) + 20;
}

/** the ground a page stands on. lists dissolve into it beneath the pills, and
 *  under the clock unless the page has a picture there. */
export function Ground({
  palette,
  picture = false,
  children,
}: {
  palette: Palette;
  picture?: boolean;
  children: ReactNode;
}) {
  const { top } = useSafeAreaInsets();
  // the full player is dark in either theme.
  const stage = useNav((s) => s.stage);
  const space = useDockSpace();
  const dark = useDark();
  const focused = useIsFocused();
  return (
    <On palette={palette}>
      <View style={{ flex: 1, backgroundColor: palette.ground }}>
        {children}
        {picture ? null : (
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
            <View style={{ height: top, backgroundColor: palette.ground }} />
            <Melt color={palette.ground} up style={{ height: 14, marginTop: -1 }} />
          </View>
        )}
        <Melt
          color={palette.ground}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: space + 26 }}
        />
      </View>
      {focused ? <StatusBar style={dark || stage ? 'light' : 'dark'} /> : null}
    </On>
  );
}

/** lets a list melt away beneath the head that stands over it. put it last in
 *  the head, which has to stand in front. */
export const Under = () => (
  <Melt
    color={useTone().ground}
    up
    style={{ position: 'absolute', left: 0, right: 0, bottom: -16, height: 17 }}
  />
);

/** the head of a page that has no artwork of its own. */
export function PageTitle({ title, end, back = false }: { title: string; end?: ReactNode; back?: boolean }) {
  const { top } = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: top + 14,
        paddingLeft: GUTTER,
        paddingRight: 12,
        paddingBottom: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
        {back ? (
          <View style={{ marginLeft: -10 }}>
            <IconButton icon="arrow-left" label="Back" onPress={leave} />
          </View>
        ) : null}
        <Text kind="display" accessibilityRole="header" style={{ flex: 1 }}>
          {title}
        </Text>
        {end}
      </View>
    </View>
  );
}

export const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** a page that is still coming, has nothing in it, or could not be read. */
export function Notice({
  busy,
  title,
  body,
  action,
}: {
  busy?: boolean;
  title?: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const tone = useTone();
  return (
    <View style={{ paddingHorizontal: 36, paddingVertical: 56, alignItems: 'center', gap: 8 }}>
      {busy ? <ActivityIndicator color={tone.dim} /> : null}
      {title ? (
        <Text kind="name" style={{ textAlign: 'center', fontSize: 18, lineHeight: 24 }}>
          {title}
        </Text>
      ) : null}
      {body ? (
        <Text ink="secondary" style={{ textAlign: 'center', maxWidth: 320 }}>
          {body}
        </Text>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: 14 }} /> : null}
    </View>
  );
}

type Asked = { isPending: boolean; error: Error | null; refetch: () => unknown };

/** what stands in for a list with no rows, whatever the reason. */
export function Waiting({ of, empty }: { of: Asked; empty: { title: string; body?: string } }) {
  if (of.isPending) return <Notice busy />;
  if (of.error) {
    return (
      <Notice
        title="This didn't load"
        body={of.error.message}
        action={{ label: 'Try again', onPress: () => void of.refetch() }}
      />
    );
  }
  return <Notice {...empty} />;
}
