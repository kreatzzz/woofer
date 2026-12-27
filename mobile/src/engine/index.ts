// one door to the engine: orders go in, answers come back as promises, and
// everything else is news that whoever listens for it hears.

import { native } from './native';
import { sample } from './sample';
import type { Answers, Config, News, Order } from './types';

export class AskError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
  }
}

// there is no engine on the web, and a sample build never signs anyone in.
export const engine =
  native && process.env.EXPO_PUBLIC_SAMPLE !== '1' ? native : sample;

type Heard<E extends News['event']> = (news: Extract<News, { event: E }>) => void;
const listeners = new Map<News['event'], Set<(news: never) => void>>();
const waiting = new Map<number, { resolve(data: unknown): void; reject(error: Error): void }>();
let lastId = 0;

export function on<E extends News['event']>(event: E, heard: Heard<E>) {
  const set = listeners.get(event) ?? new Set();
  listeners.set(event, set);
  set.add(heard as (news: never) => void);
  return () => void set.delete(heard as (news: never) => void);
}

function hear(news: News) {
  if (news.event === 'answer') {
    const asker = waiting.get(news.id);
    waiting.delete(news.id);
    if (news.error) asker?.reject(new AskError(news.error.message, news.error.status));
    else asker?.resolve(news.data);
    return;
  }
  for (const heard of [...(listeners.get(news.event) ?? [])]) heard(news as never);
}

let started = false;
export function startEngine(config: Config) {
  if (started) return;
  started = true;
  engine.start(config, hear);
}

export const send = (order: Order) => engine.send(order);

/** asks Spotify's Web API something, through the engine. */
export function ask<K extends keyof Answers>(
  question: K,
  details?: Record<string, unknown>,
): Promise<Answers[K]> {
  const id = ++lastId;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve: resolve as (data: unknown) => void, reject });
    send({ do: 'ask', id, request: details ? { [question]: details } : question });
  });
}

/** sends an order and waits for the piece of news that answers it. */
export function sendAndHear<E extends News['event']>(
  order: Order,
  event: E,
  isIt: (news: Extract<News, { event: E }>) => boolean,
  patience = 30_000,
): Promise<Extract<News, { event: E }>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      stop();
      reject(new AskError("Spotify didn't answer. Try again.", null));
    }, patience);
    const stop = on(event, (news) => {
      if (!isIt(news)) return;
      clearTimeout(timer);
      stop();
      resolve(news);
    });
    send(order);
  });
}
