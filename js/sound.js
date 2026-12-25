/* 沒有配樂。只有氣聲、一個持續的低音，和偶爾一聲磬。 */
(() => {
const S = XI.sound = { on: true, ready: false };
let ctx, master, wet, breath, bGain, crowd, cGain, drone, dGain, oscs = [];
const SCALE = [1, 9 / 8, 81 / 64, 3 / 2, 27 / 16];        // 宮商角徵羽

const noise = sec => {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0);
  let a = 0, c = 0, e = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .029; c = .985 * c + w * .032; e = .95 * e + w * .048; d[i] = (a + c + e + w * .05) * .9; }
  const n = ctx.sampleRate * .05 | 0;                      // 接縫淡化
  for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * k + d[d.length - n + i] * (1 - k); }
  const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = sec - .05; s.start(); return s;
};
const room = () => {
  const n = ctx.sampleRate * 3.4 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const k = i / n; l += (Math.random() * 2 - 1 - l) * (.55 - .45 * k); d[i] = l * Math.pow(1 - k, 2.8); } }
  const v = ctx.createConvolver(); v.buffer = b; return v;
};
const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };

S.start = () => {
  if (ctx) { if (ctx.state !== 'running' && S.on) ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ctx = new C();
  const lim = ctx.createDynamicsCompressor(); lim.connect(ctx.destination);
  master = gain(0, lim); wet = room(); wet.connect(gain(.55, master));
  const src = noise(5);
  breath = ctx.createBiquadFilter(); breath.type = 'bandpass'; breath.Q.value = .8; breath.frequency.value = 420;
  bGain = gain(0, master); bGain.connect(wet); src.connect(breath); breath.connect(bGain);
  crowd = ctx.createBiquadFilter(); crowd.type = 'bandpass'; crowd.Q.value = .5; crowd.frequency.value = 900;
  cGain = gain(0, master); src.connect(crowd); crowd.connect(cGain);
  drone = ctx.createBiquadFilter(); drone.type = 'lowpass'; drone.frequency.value = 240;
  dGain = gain(0, master); dGain.connect(wet); drone.connect(dGain);
  for (const [k, g, d] of [[1, .5, 0], [1, .4, 4], [1.5, .22, -3], [2, .16, 5], [3, .05, 2]]) {
    const o = ctx.createOscillator(); o.type = k < 2 ? 'triangle' : 'sine'; o.detune.value = d; o.frequency.value = 65.4 * k; o.connect(gain(g, drone)); o.start(); oscs.push([o, k]);
  }
  S.ready = true; S.toggle(S.on);
};
S.toggle = on => { S.on = on; if (!ctx) return; if (on) ctx.resume(); master.gain.setTargetAtTime(on ? .85 : 0, ctx.currentTime, on ? .5 : .12); };

const live = () => S.ready && S.on && ctx.state === 'running';
/* b 這口氣的量，v 變化速度，loud 人聲，key 章節 */
S.set = ({ b, v, loud, key, quiet }) => {
  if (!live()) return;
  const t = ctx.currentTime, up = v > 0;
  bGain.gain.setTargetAtTime(Math.min(.55, Math.abs(v) * (up ? 1.25 : .8)), t, .09);
  breath.frequency.setTargetAtTime(up ? 420 + 900 * b : 260 + 420 * b, t, .12);
  cGain.gain.setTargetAtTime(loud * .13, t, .25); crowd.frequency.setTargetAtTime(600 + 1200 * loud, t, .3);
  dGain.gain.setTargetAtTime(quiet ? .02 : .075 + .17 * b, t, .5); drone.frequency.setTargetAtTime(170 + 620 * b, t, .3);
  const f = 65.4 * SCALE[key % 5] * (key % 5 > 2 ? .5 : 1);
  for (const [o, k] of oscs) o.frequency.setTargetAtTime(f * k, t, 1.4);
};
S.bell = (i, g = .055) => {
  if (!live()) return;
  const t = ctx.currentTime + .01, f = 523.2 * SCALE[(i % 5 + 5) % 5];
  for (const [k, a, d] of [[1, 1, 3.4], [2.76, .42, 1.7], [5.4, .16, .7]]) {
    const o = ctx.createOscillator(), e = gain(0, wet); e.connect(gain(.5, master)); o.frequency.value = f * k; o.connect(e);
    e.gain.linearRampToValueAtTime(g * a, t + .006); e.gain.exponentialRampToValueAtTime(1e-4, t + d); o.start(t); o.stop(t + d + .1);
  }
};
S.boom = () => {
  if (!live()) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), e = gain(0, master); e.connect(wet);
  o.frequency.setValueAtTime(96, t); o.frequency.exponentialRampToValueAtTime(29, t + 1.7); o.connect(e);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.62, t + .02); e.gain.exponentialRampToValueAtTime(1e-4, t + 2.6); o.start(t); o.stop(t + 2.7);
};
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : S.on && ctx.resume(); });
})();
