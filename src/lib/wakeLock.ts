/* Screen Wake Lock：以「持有者」計數管理，任何計時器運作中就保持螢幕常亮。 */

type Sentinel = { release: () => Promise<void>; addEventListener: (t: 'release', cb: () => void) => void };

const holders = new Set<string>();
let sentinel: Sentinel | null = null;
let active = false;
const listeners = new Set<() => void>();

const supported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

function emit(v: boolean) {
  if (active === v) return;
  active = v;
  listeners.forEach((l) => l());
}

async function request() {
  if (!supported() || sentinel || document.visibilityState !== 'visible') return;
  try {
    const s = (await (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock.request(
      'screen',
    )) as Sentinel;
    sentinel = s;
    emit(true);
    s.addEventListener('release', () => {
      sentinel = null;
      emit(false);
    });
    if (holders.size === 0) void release();
  } catch {
    emit(false);
  }
}

async function release() {
  const s = sentinel;
  sentinel = null;
  emit(false);
  if (s) {
    try {
      await s.release();
    } catch {
      /* ignore */
    }
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && holders.size > 0) void request();
  });
}

export function acquireWakeLock(id: string) {
  holders.add(id);
  void request();
}

export function releaseWakeLock(id: string) {
  holders.delete(id);
  if (holders.size === 0) void release();
}

export const wakeLockStore = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  get: () => active,
  supported,
};
