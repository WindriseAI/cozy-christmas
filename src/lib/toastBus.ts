export type ToastKind = 'success' | 'error' | 'info';

export interface ToastEvent {
  kind: ToastKind;
  message: string;
}

type Listener = (ev: ToastEvent) => void;

const queue: ToastEvent[] = [];
const listeners = new Set<Listener>();
const mountListeners = new Set<() => void>();
let triggered = false;

export function showToast(kind: ToastKind, message: string): void {
  const ev: ToastEvent = { kind, message };
  if (!triggered) {
    triggered = true;
    mountListeners.forEach((fn) => fn());
  }
  if (listeners.size === 0) {
    queue.push(ev);
    return;
  }
  listeners.forEach((fn) => fn(ev));
}

export function onFirstToast(fn: () => void): () => void {
  if (triggered) {
    fn();
    return () => {};
  }
  mountListeners.add(fn);
  return () => mountListeners.delete(fn);
}

export function subscribeToasts(fn: Listener): () => void {
  listeners.add(fn);
  while (queue.length > 0) {
    const next = queue.shift();
    if (next) fn(next);
  }
  return () => listeners.delete(fn);
}

export const toastBus = {
  success: (msg: string) => showToast('success', msg),
  error: (msg: string) => showToast('error', msg),
  info: (msg: string) => showToast('info', msg)
};
