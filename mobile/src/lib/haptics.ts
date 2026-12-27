import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useSettings } from '@/settings';

const allowed = () => Platform.OS !== 'web' && useSettings.getState().haptics;

/** something caught or committed. */
export const tap = () => void (allowed() && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
/** a value moved a step. */
export const tick = () => void (allowed() && Haptics.selectionAsync());
