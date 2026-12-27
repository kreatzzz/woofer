import { type NativeModule, requireOptionalNativeModule } from 'expo';

declare class WooferEngineModule extends NativeModule<{
  onNews: (event: { news: string }) => void;
}> {
  /** starts the engine, or joins the one already running. */
  start(config: string): void;
  send(order: string): void;
  /** closes the sign-in page on Android, by opening the app over it. */
  comeBack(): void;
}

/** null on the web, where there is no engine. */
export const WooferEngine = requireOptionalNativeModule<WooferEngineModule>('WooferEngine');
