// 効果音はファイルを使わず、その場で合成する
const KEY = 'pips-dojo-sound';
let ctx = null;
let on = (() => {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
})();

export const soundOn = () => on;
export function setSoundOn(value) {
  on = value;
  try { localStorage.setItem(KEY, value ? 'on' : 'off'); } catch { /* 保存不可 */ }
}

// [周波数, 開始秒, 長さ, 波形, 音量]
const SOUNDS = {
  tap: [[880, 0, 0.05, 'triangle', 0.05]],
  pair: [[1047, 0, 0.1, 'sine', 0.1]],
  miss: [[300, 0, 0.12, 'square', 0.035]],
  right: [[784, 0, 0.12, 'triangle'], [1175, 0.1, 0.25, 'triangle']],
  wrong: [[220, 0, 0.18, 'sawtooth', 0.05], [165, 0.14, 0.28, 'sawtooth', 0.05]],
  complete: [[523, 0, 0.15], [659, 0.12, 0.15], [784, 0.24, 0.15], [1047, 0.36, 0.45]].map((n) => [...n, 'triangle']),
};

export function play(name) {
  if (!on) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime;
    for (const [freq, at, dur, type = 'sine', vol = 0.12] of SOUNDS[name] ?? []) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + at);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + at);
      osc.stop(t0 + at + dur + 0.02);
    }
  } catch { /* 音が出せない環境では無音 */ }
}
