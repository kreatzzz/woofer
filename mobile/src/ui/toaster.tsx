import { View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '@/nav';
import { useDockSpace } from './page';
import { Press } from './press';
import { Text } from './text';
import { hush, useToast } from './toast';
import { On, usePlayingPalette } from './tone';

/** one line of news above the pills, or at the top while the player is up. */
export function Toaster() {
  const toast = useToast((s) => s.toast);
  const stage = useNav((s) => s.stage);
  const palette = usePlayingPalette('raised');
  const space = useDockSpace();
  const { top } = useSafeAreaInsets();
  if (!toast) return null;
  return (
    <On palette={palette}>
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          alignItems: 'center',
          ...(stage ? { top: top + 8 } : { bottom: space - 6 }),
        }}
      >
        <Animated.View
          key={toast.id}
          entering={FadeInDown.duration(220).withInitialValues({ transform: [{ translateY: 12 }] })}
          exiting={FadeOut.duration(140)}
          accessibilityLiveRegion="polite"
          style={{
            maxWidth: 480,
            minHeight: 48,
            paddingLeft: 20,
            paddingRight: toast.undo ? 6 : 20,
            borderRadius: 24,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: palette.overlay,
            boxShadow: '0 8px 28px rgba(0, 0, 0, 0.32)',
          }}
        >
          <Text numberOfLines={3} style={{ flexShrink: 1, paddingVertical: 12 }}>
            {toast.message}
          </Text>
          {toast.undo ? (
            <Press
              onPress={() => {
                toast.undo?.();
                hush();
              }}
              style={{ paddingHorizontal: 14, height: 44, justifyContent: 'center' }}
            >
              <Text kind="name" ink="accent">
                Undo
              </Text>
            </Press>
          ) : null}
        </Animated.View>
      </View>
    </On>
  );
}
