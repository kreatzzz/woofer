import { create } from 'zustand';

export type Toast = { id: number; message: string; undo?: () => void };

export const useToast = create<{ toast: Toast | null }>(() => ({ toast: null }));

let timer: ReturnType<typeof setTimeout> | undefined;
let last = 0;

/** one line at a time. what can be undone stays long enough to be. */
export function say(message: string, undo?: () => void) {
  clearTimeout(timer);
  useToast.setState({ toast: { id: ++last, message, undo } });
  timer = setTimeout(hush, undo ? 8000 : 3500);
}

export function hush() {
  clearTimeout(timer);
  useToast.setState({ toast: null });
}
