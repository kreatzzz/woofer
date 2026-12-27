import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

/** each tab's own trail of pages. */
export default function Trail() {
  const still = useReducedMotion();
  return <Stack screenOptions={{ headerShown: false, animation: still ? 'fade' : 'default' }} />;
}
