// walks the sample app past its pages by itself, so a machine with no hands
// can take their pictures. only in builds made with EXPO_PUBLIC_SAMPLE_TOUR.

import { type Href, router } from 'expo-router';
import { go, openMenu, openSheet, openStage, useNav } from '@/nav';
import { toggle, usePlayer, known } from '@/playback/store';

const STOP = 20_000;

const stops: (() => void)[] = [
  () => go('album/album0'),
  () => go('artist/artist2'),
  () => go('playlist/list0'),
  () => go('settings'),
  () => router.navigate('/(tabs)/(search)/search' as Href),
  () => router.navigate('/(tabs)/(library)/library' as Href),
  () => {
    toggle();
    openStage();
  },
  () => openSheet('/queue'),
  () => {
    router.back();
    const song = known(usePlayer.getState().now?.uri ?? '');
    setTimeout(() => song && openMenu({ kind: 'track', item: song }), 1_500);
  },
  () => {
    router.back();
    useNav.setState({ stage: false });
  },
];

export const tour = () => stops.forEach((stop, i) => setTimeout(stop, STOP * (i + 1)));
