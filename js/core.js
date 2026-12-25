/* 工具、版面座標、輸入、呼吸與紀錄 */
(() => {
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = seed => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
// 序列在 0..1 的線性取樣
const at = (v, u) => {
  const f = clamp(u) * (v.length - 1), i = f | 0;
  return i + 1 < v.length ? v[i] + (v[i + 1] - v[i]) * (f - i) : v[v.length - 1];
};
XI.u = { clamp, lerp, ss, rng, gauss, at };

/* 座標：以螢幕中心為原點、短邊為 1，y 向上。hx、hy 是半寬與半高。 */
const V = XI.view = { W: 1, H: 1, S: 1, hx: .8, hy: .5, portrait: false, cx: 0, cy: 0, cr: .37 };
XI.layout = () => {
  V.W = innerWidth; V.H = innerHeight; V.S = Math.min(V.W, V.H);
  V.hx = V.W / V.S / 2; V.hy = V.H / V.S / 2; V.portrait = V.W <= V.H;
  if (V.portrait) { V.cx = 0; V.cy = V.hy * .36; V.cr = .36; }
  else { V.cx = V.hx * .42; V.cy = 0; V.cr = .37; }
  const s = document.documentElement.style;
  s.setProperty('--cx', V.W / 2 + V.cx * V.S + 'px');
  s.setProperty('--cy', V.H / 2 - V.cy * V.S + 'px');
};
XI.toX = px => (px - V.W / 2) / V.S;
XI.toY = py => (V.H / 2 - py) / V.S;

/* 唯一的手勢：按住是吸，放開是吐 */
const I = XI.input = { down: false, x: 0, y: 0, moved: 0, touch: matchMedia('(pointer:coarse)').matches, grab: 0 };
const FREE = 'a,button,summary,details,#nav';
let arm = 0, pressed = false;
const press = () => { if (!I.down) { I.down = pressed = true; XI.onfirst?.(); } };
const lift = () => { clearTimeout(arm); I.down = false; };
const track = e => { I.x = XI.toX(e.clientX); I.y = XI.toY(e.clientY); I.moved = performance.now(); };
addEventListener('pointerdown', e => {
  if (e.button || e.target.closest?.(FREE)) return;
  track(e);
  I.touch = e.pointerType === 'touch';
  // 觸控：等一下，確認不是要捲動
  if (I.touch) { clearTimeout(arm); arm = setTimeout(press, 130); } else press();
});
addEventListener('pointermove', track, { passive: true });
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, lift);
/* 按住的時候手指會飄。grab 1：飄一點仍算按住，拖遠了就把捲動還給他。grab 2：這一節要拖曳，整段不捲。 */
let y0 = 0, y1 = 0, drag = false;
addEventListener('touchstart', e => { y0 = y1 = e.touches[0].clientY; drag = false; }, { passive: true });
addEventListener('touchmove', e => {
  const y = e.touches[0].clientY;
  if (drag || I.down && I.grab) {
    if (e.cancelable) e.preventDefault();
    if (!drag && I.grab === 1 && Math.abs(y - y0) > 60) { drag = true; lift(); }
    if (drag) scrollBy(0, y1 - y);
  }
  y1 = y;
}, { passive: false });
// 手機只准在放開手指的瞬間開聲音
addEventListener('touchend', () => { if (pressed) XI.onfirst?.(); });
document.addEventListener('visibilitychange', () => document.hidden && lift());
addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.target.closest?.('button,summary')) return;
  e.preventDefault();
  if (!e.repeat) press();
});
addEventListener('keyup', e => { if (e.code === 'Space') lift(); });
addEventListener('contextmenu', e => { if (I.touch) e.preventDefault(); });
addEventListener('dragstart', e => e.preventDefault());

/* 一口氣。吸得慢、越滿越難；吐得快。整頁共用這一口。 */
const B = XI.breath = { b: 0, hold: false, t: 0, full: 0, forced: false, locked: false };
const rec = XI.rec = { breaths: [], first: null, longest: 0 };
let cur = null, acc = 0;
const STEP = 1 / 25;
const close = () => {
  if (cur && cur.tu > .25) {
    cur.top = Math.max(...cur.up);
    rec.breaths.push(cur);
    if (cur.tu > rec.longest) { rec.longest = cur.tu; if (cur.tu >= .8 && cur.td > .3) rec.best = cur; }
    if (!rec.first && cur.tu >= .8 && cur.td > .3) rec.first = cur;
  }
  cur = null;
};
XI.stepBreath = (dt, limit) => {
  if (!I.down) B.locked = false;
  const on = I.down && !B.locked;
  if (on && !B.hold) { close(); cur = { up: [B.b], down: [], tu: 0, td: 0 }; B.t = 0; B.full = 0; B.forced = false; acc = 0; }
  B.hold = on;
  if (on) {
    B.t += dt; cur.tu += dt;
    B.b = Math.min(1, B.b + dt * .29 * (1 - .55 * B.b));
    if (B.b >= 1 && (B.full += dt) > 1.6 && limit) { B.forced = true; B.locked = true; }
  } else if (B.b > 0) {
    B.b = Math.max(0, B.b - dt * .42 * (.35 + B.b));
    if (cur) cur.td += dt;
  }
  if (cur && (acc += dt) >= STEP) { acc = 0; (on ? cur.up : cur.down).push(B.b); }
  if (cur && !on && B.b === 0) { cur.down.push(0); close(); }
};

/* 只在標點後換行。Safari 的 keep-all 不認標點，所以直接把位置標出來 */
XI.brk = s => s.replace(/([，。、：；？！」』）])(?![，。、：；？！」』）])/g, '$1<wbr>');

const NUM = '〇一二三四五六七八九';
/* 十以上百以下用中文數字，其餘給阿拉伯數字 */
XI.han = n => n < 10 ? NUM[n] : n < 20 ? '十' + (n % 10 ? NUM[n % 10] : '') : n < 100 ? NUM[n / 10 | 0] + '十' + (n % 10 ? NUM[n % 10] : '') : String(n);
})();
