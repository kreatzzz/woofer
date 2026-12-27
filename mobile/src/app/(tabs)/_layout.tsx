import { type Href, router, Tabs, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { closeStage, type Tab, useNav } from '@/nav';
import { Dock } from '@/ui/dock';
import { Stage } from '@/ui/stage';
import { Toaster } from '@/ui/toaster';

const ROOTS: Record<Tab, string> = {
  home: '/(tabs)/(home)',
  search: '/(tabs)/(search)/search',
  library: '/(tabs)/(library)/library',
};

function show(tab: Tab) {
  closeStage();
  // the chosen tab again walks its trail back to the start.
  if (useNav.getState().tab === tab) router.dismissTo(ROOTS[tab] as Href);
  else router.navigate(ROOTS[tab] as Href);
}

const none = () => null;

export default function TabsLayout() {
  const segments = useSegments() as string[];
  const at = segments[1]?.replace(/[()]/g, '') as Tab | undefined;
  useEffect(() => {
    if (at && at in ROOTS) useNav.setState({ tab: at });
  }, [at]);
  return (
    <View style={{ flex: 1 }}>
      <Tabs tabBar={none} screenOptions={{ headerShown: false, animation: 'none' }}>
        <Tabs.Screen name="(home)" />
        <Tabs.Screen name="(search)" />
        <Tabs.Screen name="(library)" />
      </Tabs>
      <Dock onTab={show} />
      <Stage />
      <Toaster />
    </View>
  );
}
