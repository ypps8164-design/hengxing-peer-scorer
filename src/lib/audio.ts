/* 以 Web Audio API 即時合成所有音效，不需任何外部音檔（離線可用）。 */

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

function getCtx(): Ctx | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** iOS / Android 需在使用者手勢內解鎖音訊 */
export function unlockAudio() {
  const c = getCtx();
  if (!c) return;
  const buf = c.createBuffer(1, 1, 22050);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.connect(c.destination);
  src.start(0);
}

interface ToneOpts {
  freq: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  at?: number;
  slideTo?: number;
}

function tone({ freq, dur, type = 'sine', gain = 0.22, at = 0, slideTo }: ToneOpts) {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.setValueAtTime(gain, t0 + Math.max(0.012, dur - 0.05));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  /** 得分短嗶聲：分數越高音越亮，高分技術加一聲 */
  score(points = 1) {
    if (!enabled) return;
    const f = 980 + Math.min(points, 6) * 70;
    tone({ freq: f, dur: 0.09, type: 'square', gain: 0.12 });
    if (points >= 3) tone({ freq: f * 1.26, dur: 0.1, type: 'square', gain: 0.12, at: 0.1 });
  },
  /** 扣分 / 失誤低音 */
  penalty() {
    if (!enabled) return;
    tone({ freq: 220, dur: 0.32, type: 'sawtooth', gain: 0.16, slideTo: 130 });
  },
  minor() {
    if (!enabled) return;
    tone({ freq: 330, dur: 0.12, type: 'triangle', gain: 0.25 });
  },
  major() {
    if (!enabled) return;
    tone({ freq: 196, dur: 0.28, type: 'sawtooth', gain: 0.15, slideTo: 120 });
  },
  /** 最後 10 秒倒數提示音（最後 3 秒較高音） */
  tick(secLeft: number) {
    if (!enabled) return;
    tone({ freq: secLeft <= 3 ? 1320 : 880, dur: 0.07, type: 'sine', gain: 0.3 });
  },
  /** 時間到長鳴聲 */
  buzzer() {
    if (!enabled) return;
    tone({ freq: 392, dur: 1.4, type: 'square', gain: 0.12 });
    tone({ freq: 396, dur: 1.4, type: 'sawtooth', gain: 0.08 });
  },
  /** 回合／比賽判定 */
  decision() {
    if (!enabled) return;
    [523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.16, type: 'triangle', gain: 0.25, at: i * 0.12 }));
  },
  undo() {
    if (!enabled) return;
    tone({ freq: 660, dur: 0.08, type: 'sine', gain: 0.18, slideTo: 440 });
  },
  tap() {
    if (!enabled) return;
    tone({ freq: 740, dur: 0.04, type: 'sine', gain: 0.12 });
  },
  fanfare() {
    if (!enabled) return;
    [523, 659, 784, 1047].forEach((f, i) =>
      tone({ freq: f, dur: i === 3 ? 0.5 : 0.14, type: 'triangle', gain: 0.25, at: i * 0.13 }),
    );
  },
};
