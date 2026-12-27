import * as Device from 'expo-device';
import { create } from 'zustand';
import { startEngine, send } from '@/engine';
import type { Config } from '@/engine/types';
import { keep, recall } from '@/lib/store';

export type Settings = {
  theme: 'system' | 'dark' | 'light';
  deviceName: string;
  bitrate: 96 | 160 | 320;
  normalisation: boolean;
  autoplay: boolean;
  gapless: boolean;
  cacheMb: number;
  haptics: boolean;
  /** what lyrics are translated into. */
  language: string;
};

const locale = Intl.DateTimeFormat().resolvedOptions().locale || 'en';
const DEFAULTS: Settings = {
  theme: 'system',
  deviceName: Device.deviceName ?? Device.modelName ?? 'Woofer',
  bitrate: 320,
  normalisation: false,
  autoplay: true,
  gapless: true,
  cacheMb: 512,
  haptics: true,
  language: locale.toLowerCase().startsWith('zh') ? locale : (locale.split('-')[0] ?? 'en'),
};

export const useSettings = create<Settings>(() => ({
  ...DEFAULTS,
  ...recall<Partial<Settings>>('settings'),
}));

const config = (s: Settings): Config => ({
  deviceName: s.deviceName.trim() || 'Woofer',
  bitrate: s.bitrate,
  normalisation: s.normalisation,
  autoplay: s.autoplay,
  gapless: s.gapless,
  cacheMb: s.cacheMb,
});

export const wakeEngine = () => startEngine(config(useSettings.getState()));

export function change(next: Partial<Settings>) {
  const before = JSON.stringify(config(useSettings.getState()));
  useSettings.setState(next);
  const settings = useSettings.getState();
  keep('settings', settings);
  // the engine restarts to take these, so only when one really changed.
  const after = config(settings);
  if (JSON.stringify(after) !== before) send({ do: 'configure', config: after });
}
