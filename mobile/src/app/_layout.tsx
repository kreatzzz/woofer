import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { on } from '@/engine';
import { tour } from '@/engine/tour';
import { queries } from '@/library/queries';
import { useNav } from '@/nav';
import { beginPlayback, usePlayer } from '@/playback/store';
import { wakeEngine } from '@/settings';
import { SIGNATURE, toned } from '@/theme/color';
import { useDark } from '@/ui/tone';
import { beginSignIn } from '@/sign-in';

void SplashScreen.preventAutoHideAsync();

// once per launch, before anything is drawn: listeners first, then the engine
// that talks to them.
beginPlayback();
beginSignIn();
// a song liked in Spotify's own app shows up here on the next look.
on('remoteChanged', () => void queries.invalidateQueries({ queryKey: ['queue'] }));
wakeEngine();
if (process.env.EXPO_PUBLIC_SAMPLE_TOUR === '1') tour();

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function Root() {
  const [fonts, failed] = useFonts({
    'Figtree-Regular': require('../../assets/fonts/Figtree-Regular.ttf'),
    'Figtree-Medium': require('../../assets/fonts/Figtree-Medium.ttf'),
    'Figtree-SemiBold': require('../../assets/fonts/Figtree-SemiBold.ttf'),
    'Figtree-Bold': require('../../assets/fonts/Figtree-Bold.ttf'),
  });
  const status = usePlayer((s) => s.auth.status);
  const user = usePlayer((s) => s.user);
  const dark = useDark();
  const stage = useNav((s) => s.stage);
  const ground = toned(SIGNATURE, 'quiet', dark).ground;
  const ready = (fonts || failed) && status !== 'starting';
  // someone signed in before stays inside while the line reconnects.
  const inside = status === 'connected' || (status === 'connecting' && user !== null);
  const { height } = useWindowDimensions();
  // the full player is dark in either theme.
  const clock = dark || stage ? 'light' : 'dark';

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  useEffect(() => void SystemUI.setBackgroundColorAsync(ground), [ground]);

  if (!ready) return null;
  const sheet = {
    presentation: 'formSheet',
    sheetCornerRadius: 30,
    sheetGrabberVisible: false,
    contentStyle: { backgroundColor: 'transparent' },
  } as const;
  const tall = { ...sheet, sheetAllowedDetents: [height > 700 ? 0.72 : 0.9, 1] };
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: ground }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queries}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: ground },
              // since iOS 27 only a screen can colour the clock. on Android
              // each page does.
              statusBarStyle: Platform.OS === 'ios' ? clock : undefined,
            }}
          >
            <Stack.Protected guard={inside}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="queue" options={tall} />
              <Stack.Screen name="devices" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
              <Stack.Screen name="menu" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
              <Stack.Screen name="add-to" options={tall} />
              <Stack.Screen name="playlist-form" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
            </Stack.Protected>
            <Stack.Protected guard={!inside}>
              <Stack.Screen name="welcome" options={{ animation: 'fade', statusBarStyle: Platform.OS === 'ios' ? 'dark' : undefined }} />
            </Stack.Protected>
          </Stack>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
