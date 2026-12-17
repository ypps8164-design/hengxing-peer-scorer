import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { acquireWakeLock, releaseWakeLock, wakeLockStore } from '../lib/wakeLock';

/* ---------- localStorage 持久化狀態 ---------- */
export function useLocalStorage<T>(key: string, initial: T | (() => T), merge = false) {
  const [value, setValue] = useState<T>(() => {
    const init = typeof initial === 'function' ? (initial as () => T)() : initial;
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return init;
      const parsed = JSON.parse(raw) as T;
      if (merge && init && typeof init === 'object' && !Array.isArray(init)) return { ...init, ...parsed };
      return parsed;
    } catch {
      return init;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* 儲存空間已滿或私密模式 */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

/* ---------- 計時器（以累積毫秒為準，暫停不漂移） ---------- */
export function useClock() {
  const [running, setRunning] = useState(false);
  const baseRef = useRef(0);
  const startRef = useRef<number | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 50);
    return () => window.clearInterval(id);
  }, [running]);

  const read = useCallback(
    () => baseRef.current + (startRef.current !== null ? performance.now() - startRef.current : 0),
    [],
  );

  const start = useCallback(() => {
    if (startRef.current !== null) return;
    startRef.current = performance.now();
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    if (startRef.current === null) return;
    baseRef.current += performance.now() - startRef.current;
    startRef.current = null;
    setRunning(false);
  }, []);

  const reset = useCallback(() => {
    baseRef.current = 0;
    startRef.current = null;
    setRunning(false);
    setTick((t) => t + 1);
  }, []);

  return { elapsed: read(), running, start, pause, reset, read };
}

/* ---------- 防休眠 ---------- */
export function useWakeLock(id: string, on: boolean) {
  useEffect(() => {
    if (on) acquireWakeLock(id);
    else releaseWakeLock(id);
    return () => releaseWakeLock(id);
  }, [id, on]);
}

export function useWakeLockActive() {
  return useSyncExternalStore(wakeLockStore.subscribe, wakeLockStore.get, () => false);
}

/* ---------- 全螢幕 ---------- */
type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

export function useFullscreen() {
  const get = () => {
    const d = document as FsDoc;
    return !!(d.fullscreenElement || d.webkitFullscreenElement);
  };
  const [isFs, setIsFs] = useState(get);
  useEffect(() => {
    const on = () => setIsFs(get());
    document.addEventListener('fullscreenchange', on);
    document.addEventListener('webkitfullscreenchange', on);
    return () => {
      document.removeEventListener('fullscreenchange', on);
      document.removeEventListener('webkitfullscreenchange', on);
    };
  }, []);
  const el = document.documentElement as FsEl;
  const supported = !!(el.requestFullscreen || el.webkitRequestFullscreen);
  const toggle = useCallback(async () => {
    const d = document as FsDoc;
    const e = document.documentElement as FsEl;
    try {
      if (get()) await (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.());
      else await (e.requestFullscreen?.({ navigationUI: 'hide' }) ?? e.webkitRequestFullscreen?.());
    } catch {
      /* 使用者拒絕或不支援 */
    }
  }, []);
  return { isFs, toggle, supported };
}

/* ---------- 點擊外部關閉 ---------- */
export function useOutside<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', h, true);
    return () => document.removeEventListener('pointerdown', h, true);
  }, [open, onClose]);
  return ref;
}
