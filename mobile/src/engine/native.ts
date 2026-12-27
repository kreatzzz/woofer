import { WooferEngine } from '../../modules/woofer-engine';
import type { Engine, News } from './types';

export const native: Engine | null = WooferEngine && {
  sample: false,
  start(config, listener) {
    WooferEngine!.addListener('onNews', ({ news }) => listener(JSON.parse(news) as News));
    WooferEngine!.start(JSON.stringify(config));
  },
  send(order) {
    WooferEngine!.send(JSON.stringify(order));
  },
};
