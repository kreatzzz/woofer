import { type ReactNode } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Palette } from '@/theme/color';
import { useNav } from '@/nav';
import { Text } from './text';
import { On, usePlayingPalette } from './tone';

const IOS = Platform.OS === 'ios';

/** a sheet over the page, with a trace of the colour of what it is about. */
export function Sheet({
  title,
  end,
  palette: given,
  fill = false,
  children,
}: {
  title?: string;
  end?: ReactNode;
  palette?: Palette;
  /** a list fills the sheet; a menu is as tall as its rows. */
  fill?: boolean;
  children: ReactNode;
}) {
  // over the full player, which is dark in either theme, sheets are too.
  const stage = useNav((s) => s.stage);
  const own = usePlayingPalette('sheet', stage ? true : undefined);
  const palette = given ?? own;
  const { bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <On palette={palette}>
      {/* an iPhone keeps room for its home bar beneath the sheet's own foot. */}
      {IOS ? (
        <View
          style={{ position: 'absolute', top: '100%', left: 0, right: 0, height: 80, marginTop: -1, backgroundColor: palette.ground }}
        />
      ) : null}
      <View
        style={{
          backgroundColor: palette.ground,
          paddingBottom: fill ? 0 : IOS ? 4 : Math.max(bottom, 14) + 6,
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
          overflow: 'hidden',
          // a browser has no sheets of its own; there it is a page.
          ...(fill ? { flex: 1, minHeight: Platform.OS === 'web' ? height : undefined } : {}),
        }}
      >
        <View
          style={{
            alignSelf: 'center',
            width: 38,
            height: 5,
            marginTop: 9,
            borderRadius: 3,
            backgroundColor: palette.outline,
          }}
        />
        {title ? (
          <View
            style={{
              minHeight: 58,
              paddingLeft: 22,
              paddingRight: 10,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Text kind="section" accessibilityRole="header" style={{ flex: 1 }}>
              {title}
            </Text>
            {end}
          </View>
        ) : null}
        {children}
      </View>
    </On>
  );
}
