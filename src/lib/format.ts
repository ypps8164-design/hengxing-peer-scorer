const pad = (n: number) => String(n).padStart(2, '0');

export function dateKey(ts: number = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function timeLabel(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dateTimeLabel(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${timeLabel(ts)}`;
}

/** 計時顯示：M:SS；showTenths 時 10 秒內顯示 S.d */
export function clockLabel(ms: number, showTenths = false): string {
  const safe = Math.max(0, ms);
  if (showTenths && safe < 10_000) return (Math.floor(safe / 100) / 10).toFixed(1);
  const total = Math.ceil(safe / 1000);
  return `${Math.floor(total / 60)}:${pad(total % 60)}`;
}

export function elapsedLabel(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(total / 60)}:${pad(total % 60)}`;
}

export const uid = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

/** 貼上名單時以換行、逗號、頓號、分號分隔 */
export function parseNames(text: string): string[] {
  return text
    .split(/[\n\r,，、;；\t]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function uniq(list: string[]): string[] {
  return Array.from(new Set(list.map((s) => s.trim()).filter(Boolean)));
}
