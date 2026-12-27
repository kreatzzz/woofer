// small things kept between runs, one JSON file each. the engine keeps the
// sign-in itself, so nothing here is secret.
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const web = Platform.OS === 'web';

export function recall<T>(name: string): T | null {
  try {
    if (web) return JSON.parse(globalThis.localStorage?.getItem(name) ?? 'null') as T | null;
    const file = new File(Paths.document, `${name}.json`);
    return file.exists ? (JSON.parse(file.textSync()) as T) : null;
  } catch {
    return null;
  }
}

export function keep(name: string, value: unknown) {
  try {
    if (web) return globalThis.localStorage?.setItem(name, JSON.stringify(value));
    const file = new File(Paths.document, `${name}.json`);
    if (!file.exists) file.create();
    file.write(JSON.stringify(value));
  } catch {
    // a full disk loses a preference, never the song.
  }
}
