/* 每個世界都是一個真的在跑的小模型，共用同一群人、同一條線、同一口氣。
   介面：step(dt,c) 推進；field(o) 交出那條線；dots(c) 告訴每個人該去哪；you(y) 你在哪。 */
(() => {
const { clamp, lerp, ss, rng, gauss, at } = XI.u;
const V = XI.view, I = XI.input, B = XI.breath, D = XI.data, rec = XI.rec, TAU = Math.PI * 2;
const $ = id => document.getElementById(id);
const ease = XI.u.ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const fmt = n => Math.round(n).toLocaleString('en-US');
const say = XI.say = (id, s) => { const e = $(id); if (e._s !== s) { e._s = s; e.innerHTML = XI.brk(s); } };
const set = (o, t, ...v) => { o.t = t; o.v.fill(0); for (let i = 0; i < v.length; i++) o.v[i] = v[i]; };
const W = XI.worlds = {};

Object.assign(rec, { tops: 0, years: 0, held: 0, ideas: 0, falls: 0 });

/* ── 人 ── */
const N = I.touch ? 2000 : 3000, F = () => new Float32Array(N);
const P = XI.points = {
  N, n: 0, k: 5, rects: [], buf: new Float32Array(N * 4),
  x: F(), y: F(), r: F(), a: F(), tx: F(), ty: F(), tr: F(), ta: F()
};
const hu = F(), hv = F(), z1 = F(), z2 = F();
{
  const r = rng(11);
  for (let i = 0; i < N; i++) {
    hu[i] = (.5 + i * .7548776662 + (r() - .5) * .014) % 1;
    hv[i] = (.5 + i * .5698402910 + (r() - .5) * .014) % 1;
    z1[i] = r(); z2[i] = r();
  }
}
P.step = dt => {
  const e = 1 - Math.exp(-P.k * dt), ea = 1 - Math.exp(-7 * dt), { x, y, r, a, tx, ty, tr, ta, buf, rects } = P;
  let n = 0;
  for (let i = 0; i < N; i++) {
    x[i] += (tx[i] - x[i]) * e; y[i] += (ty[i] - y[i]) * e; r[i] += (tr[i] - r[i]) * e; a[i] += (ta[i] - a[i]) * ea;
    let al = a[i];
    if (al < .004) continue;
    for (const c of rects) al *= clamp(Math.max(Math.abs(x[i] - c[0]) - c[2], Math.abs(y[i] - c[1]) - c[3]) * 30);
    if (al < .004) continue;
    buf[n] = x[i]; buf[n + 1] = y[i]; buf[n + 2] = r[i]; buf[n + 3] = al; n += 4;
  }
  P.n = n / 4;
};
const nobody = () => P.ta.fill(0);

/* 頁面自己的呼吸，借用你的第一口 */
XI.amb = (t, rate = 1, phase = 0) => {
  const f = rec.first, up = f ? clamp(f.tu, 2, 9) : 4.4, dn = f ? clamp(f.td, 1.4, 6) : 3, per = up + dn + .9;
  let x = (t * rate + phase * per) % per; if (x < 0) x += per;
  if (x < up) return f ? at(f.up, x / up) / f.top : Math.sin(x / up * Math.PI / 2);
  if (x < up + dn) return f ? at(f.down, (x - up) / dn) / f.top : 1 - ss(0, 1, (x - up) / dn);
  return 0;
};

/* 一段會捲動的時間 */
const trace = T => {
  const cap = 4096, t = new Float64Array(cap), v = new Float32Array(cap); let n = 0;
  return {
    push(now, x) { t[n % cap] = now; v[n % cap] = x; n++; },
    fill(out, now, f) {
      let j = Math.max(0, n - cap);
      for (let c = 0; c < 1024; c++) {
        const s = now - (1 - c / 1023) * T;
        while (j < n - 1 && t[(j + 1) % cap] <= s) j++;
        const p = j % cap, q = Math.min(j + 1, n - 1) % cap, d = t[q] - t[p];
        out[c] = f(d > 0 ? lerp(v[p], v[q], clamp((s - t[p]) / d)) : v[p], c);
      }
    }
  };
};
const row = () => new Float32Array(1024);
const lineAt = (cur, x) => (at(cur, x / (2 * V.hx) + .5) - .5) * 2 * V.hy;

/* ───────────── 一息 ───────────── */
const full = () => Math.hypot(V.hx, V.hy) * 1.12;
W.breath = {
  R: 0, went: false, peak: 0, idle: 0,
  step(dt, c) {
    const rest = .034 + .011 * Math.sin(c.t * 1.5);
    this.R = lerp(rest, full(), Math.pow(B.b, 1.3));
    if (!c.on) return;
    this.idle += dt;
    let s, u = '', done = false;
    if (B.hold) {
      if (!this.went || B.t < .1) this.peak = 0;
      this.went = true; this.peak = Math.max(this.peak, B.b);
      s = B.b < .5 ? '吸。' : B.b < .995 ? '再多一點。' : '滿了。';
      if (B.b >= .995) u = '還能再吸嗎？';
    } else if (B.b > .02) {
      s = B.forced ? '撐不住了。' : '吐。';
      if (B.forced) u = '沒有人能一直吸氣。';
    } else if (!this.went) {
      s = '按住，吸氣。';
      u = I.touch ? '用手指按住畫面任何地方。請真的吸一口氣。' : '滑鼠、空白鍵都可以。請真的吸一口氣。';
    } else if (this.peak < .6) {
      s = '再深一點。'; u = '按久一點，吸到吸不下為止。';
    } else {
      s = '這就是全部了。'; u = '後面只是看它，在別的地方怎麼發生。'; done = true;
    }
    say('cue0', s); say('cue0s', u);
    $('down').classList.toggle('on', done || (!B.hold && B.b < .02 && this.idle > 16));
  },
  field(o) { set(o, 1, 0, 0, this.R, .15); },
  dots: nobody,
  you(y) { y(0, 0, .0095, 1, 9); }
};

W.still = {
  R: -.05,
  at: () => V.portrait ? [-V.hx * .3, -V.hy * .34] : [V.cx, V.cy],
  step(dt, c) { this.on = c.id !== 'wen'; this.R = ease(this.R, this.on ? .05 + .185 * XI.amb(c.t) : -.06, 8, dt); },
  field(o) { set(o, 1, ...this.at(), this.R, .2); },
  dots: nobody,
  you(y) { y(...this.at(), .0095, this.on ? 1 : 0, 7); }
};

/* 字在呼吸 */
W.lung = {
  x: 0, y: 0, R: .2, n: 0, grow: 0,
  step(dt, c) {
    const zi = c.id === 'zi', r = (zi ? $('g-zi').ownerSVGElement : document.querySelector('.word')).getBoundingClientRect();
    this.x = ease(this.x, XI.toX(r.left + r.width / 2), 9, dt);
    this.y = ease(this.y, XI.toY(r.top + r.height / 2), 14, dt);
    const h = r.height / V.S, a = XI.amb(c.t), k = zi ? 0 : c.i;
    let R;
    this.n = ease(this.n, k === 2 ? 1 : .3, 4, dt);
    if (k === 0) R = .36 + .19 * a;
    else if (k === 1) R = .34 + .11 * XI.amb(c.t, 1.7) + .06 * XI.amb(c.t, 1.9, .4);
    else if (k === 2) R = .42 + .075 * Math.sin(c.t * 2.9) + .05 * Math.sin(c.t * 7.3) + .03 * Math.sin(c.t * 17.1);
    else if (k === 3) R = .30 + .42 * Math.pow((c.t / 9) % 1, 1.6);      // 只長不停，直到歸零
    else if (k === 4) R = .36 + .19 * XI.amb(c.t, .5);
    else R = .5 + 1.5 * XI.amb(c.t, .8);
    this.R = ease(this.R, R * h, 7, dt);
    if (zi) {
      const b = B.b > .02 ? B.b : a;
      $('g-zi').setAttribute('transform', `translate(0 ${-26 * b})`);
      $('g-xin').setAttribute('transform', `translate(${-500 * .07 * b} ${26 * b}) scale(${1 + .07 * b})`);
    }
  },
  field(o) { set(o, 1, this.x, this.y, this.R, this.n); },
  dots: nobody,
  you(y) { y(this.x, this.y, .009, 0, 6); }
};

/* 四個胸腔：同一口氣，大小不同、快慢不同 */
const CH = [[-.80, .034, 2.2, 0], [-.53, .066, 1.3, .3], [-.18, .112, .8, .55], [.32, .185, .45, .8]];
W.chests = {
  y: () => V.portrait ? -V.hy * .62 : -.235,
  step() {
    const m = Math.min(1, V.hx / .8), y = V.H / 2 - this.y() * V.S;
    [...$('chlab').children].forEach((e, j) => e.style.transform = `translate(calc(${V.W / 2 + CH[j][0] * V.hx * V.S}px - 50%),${y + (CH[j][1] * m + .022) * V.S}px)`);
  },
  field(o) { set(o, 0, -.5); },
  dots(c) {
    nobody(); P.k = 9;
    const y0 = this.y(), m = Math.min(1, V.hx / .8);
    for (let j = 0; j < 4; j++) {
      const [x, r, rate, ph] = CH[j];
      P.tx[j] = x * V.hx; P.ty[j] = y0;
      P.tr[j] = r * m * (.56 + .44 * XI.amb(c.t, rate, ph)); P.ta[j] = 1;
    }
  },
  you(y) { y(-.80 * V.hx, this.y(), .0075 * Math.min(1, V.hx / .8), 1, 9); }
};

/* ───────────── 人群：相位耦合振子（Kuramoto） ───────────── */
W.crowd = {
  th: F(), om: F(), K: 0, r: 0, tr: trace(15), cur: row(), lvl: -.4, z: 40, t: 0, seen: false,
  init() {
    const r = rng(5);
    for (let i = 0; i < N; i++) { this.th[i] = r() * TAU; this.om[i] = 1.18 + .30 * gauss(r); }
  },
  step(dt, c) {
    this.t += dt;
    const zoom = c.id === 'yi', auto = c.id === 'he' && !B.hold;
    const on = B.hold || (auto && (this.t % 17) < 9);
    this.K = ease(this.K, on && !zoom ? 2.4 : 0, on ? 1.5 : 2.2, dt);
    let sx = 0, sy = 0; const { th, om } = this;
    for (let i = 0; i < N; i++) { sx += Math.cos(th[i]); sy += Math.sin(th[i]); }
    sx /= N; sy /= N; this.r = Math.hypot(sx, sy);
    for (let i = 0; i < N; i++) th[i] = (th[i] + dt * (om[i] + this.K * (sy * Math.cos(th[i]) - sx * Math.sin(th[i])))) % TAU;
    this.tr.push(this.t, sy);
    const amp = V.portrait ? .15 : .235, base = V.portrait ? .2 : .27;
    this.tr.fill(this.cur, this.t, v => base + amp * v);
    XI.gl.curve(0, this.cur);
    this.lvl = ease(this.lvl, zoom ? -2 * V.hy * (base + .06) : 0, zoom ? 6 : 1.8, dt);
    const k = zoom ? c.p : 1;
    const lz = k < .25 ? lerp(3.75, 3.5, k * 4) : k < .5 ? lerp(3.5, 2.55, ss(.25, .36, k)) : k < .75 ? lerp(2.55, 2.0, ss(.5, .61, k)) : lerp(2, 0, ss(.75, .97, k));
    this.z = Math.exp(ease(Math.log(this.z), lz, 9, dt));
    this.all = zoom ? ss(.75, .82, c.p) : 1;
    if (!c.on || c.id !== 'tong') return;
    if (this.r > .8) this.seen = true;
    say('tong-p', B.hold
      ? this.r < .55 ? '他們開始看著彼此。' : '現在他們一起吸，一起吐。沒有人下令。'
      : this.seen && this.r > .3 ? '放開以後，還要好一陣子，他們才會各自想起自己。'
      : this.seen ? '人還是同一群，想要和害怕也沒有變少。只是又不同步了。'
      : '每個點是一個人。有人正想要，有人正害怕，各有各的呼吸。加在一起，幾乎是一條平線。');
  },
  cue() { return clamp(this.r * 1.1); },
  field(o) { set(o, 2, 0, .006, this.lvl); },
  dots() {
    const { z, th } = this, q = Math.pow(z, .72); P.k = 12;
    const near = V.portrait ? [[.0165, .003], [-.010, -.021]] : [[.0275, .003], [-.0195, -.0225]];
    for (let i = 0; i < N; i++) {
      const s = .5 + .5 * Math.sin(th[i]);
      let X = (hu[i] - .5) * 2.05 * V.hx, Y = (hv[i] - .5) * 2.05 * V.hy, al = this.all;
      if (i === 1 || i === 2) { [X, Y] = near[i - 1]; al = 1; }
      P.tx[i] = X * z; P.ty[i] = Y * z;
      P.tr[i] = (.0013 + .0040 * s) * q; P.ta[i] = i ? al * (.35 + .65 * s) : 0;
    }
  },
  you(y) { y(0, 0, .0068 * Math.pow(this.z, .55), 1, 9); }
};
W.crowd.init();

/* ───────────── 股市：每一個買的人，都用掉一個還沒買的人 ───────────── */
W.market = {
  inn: new Uint8Array(N), ord: null, nin: 0, F: .3, tr: trace(17), cur: row(), t: 0, mode: 'free', w: 0, rest: 0, carry: 0, last: '',
  init() {
    const r = rng(3); this.ord = [...Array(N).keys()];
    for (let i = N - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[this.ord[i], this.ord[j]] = [this.ord[j], this.ord[i]]; }
    this.move(N * .3 | 0); this.r = rng(21);
    for (let t = -17; t < 0; t += .1) this.tr.push(t, this.level(.3 + .05 * Math.sin(t * .9) + .03 * Math.sin(t * 2.3)));
  },
  // ord 前 nin 個人在場內
  move(n) {
    n = clamp(Math.round(n), 0, N);
    while (this.nin < n) this.inn[this.ord[this.nin++]] = 1;
    while (this.nin > n) this.inn[this.ord[--this.nin]] = 0;
  },
  level: f => .085 + .925 * Math.pow(f, .94),
  price: f => 100 * Math.exp(3.1 * (f - .1)),
  step(dt, c) {
    this.t += dt;
    const id = c.id, f = this.nin / N, r = this.r;
    let rate = 0;
    this.w += (-this.w * 1.6 + (r() - .5) * 11 * Math.sqrt(dt / .016) * .35) * dt;
    if (this.mode === 'crash') {
      this.rest += dt;
      rate = -N * (.05 + 1.1 * Math.pow(clamp(this.rest / 1.3), 2)) * (.25 + f);
      if (f < .055) { this.mode = 'low'; this.rest = 0; }
    } else if (this.mode === 'low') {
      this.rest += dt; if (this.rest > (id === 'ding' ? 5 : 2.6)) this.mode = 'free';
    } else if (id === 'xian') {
      const goal = .40 + .13 * Math.sin(this.t * .37) + .07 * Math.sin(this.t * 1.13 + 2) + .03 * Math.sin(this.t * 3.1);
      rate = (goal - f) * N * 1.6;
    } else {
      const buy = id === 'mai' ? B.hold : id === 'ding';
      if (buy) rate = N * (.045 + .30 * f * (1.25 - f)) * (1 + .5 * Math.sin(this.t * 2.6) * (f < .9));
      else rate = f > .1 ? -N * (.02 + .05 * f) * (id === 'mai' ? 1 : 3) : N * .02;
      if (this.nin >= N) {
        this.mode = 'crash'; this.rest = 0;
        if (id === 'mai') rec.tops++;
        if (c.on) XI.sound.boom();
      }
    }
    this.carry += rate * dt; const d = Math.trunc(this.carry); this.carry -= d;
    if (d) this.move(this.nin + d);
    if (this.mode === 'free' && (id === 'mai' || id === 'ding') && rate > 0 && N - this.nin < 3) this.move(N);
    this.F = ease(this.F, this.nin / N, 14, dt);
    this.h = this.level(this.F) + .012 * this.w * (1 - this.F) * 1.6;
    this.tr.push(this.t, this.h); this.tr.fill(this.cur, this.t, v => v); XI.gl.curve(1, this.cur);
    if (!c.on || id !== 'mai') return;
    const out = N - this.nin;
    say('mai-n', fmt(out)); say('mai-p', fmt(this.price(this.F)));
    let s;
    if (this.mode === 'crash') s = B.hold && this.rest > .5 ? '按著也沒有用了。' : '沒有下一個人了。';
    else if (this.mode === 'low') s = '跌，不需要理由。只需要沒有人再買。';
    else if (B.hold) s = f < .3 ? '有人買，線就往上走一點。' : f < .66 ? '漲了，所以更多人想買。' : '剩下的黑，愈來愈少。';
    else if (this.last === 'hold' || f > .2) s = '你一停手，它就開始往下滑。';
    else s = '黑的地方，每個白點都還沒進場。';
    if (B.hold) this.last = 'hold'; else if (f < .13) this.last = '';
    say('mai-c', s);
  },
  cue() { return this.F; },
  field(o) { set(o, 2, 1, .005, 0); },
  dots() {
    P.k = 7;
    for (let i = 0; i < N; i++) {
      const x = (hu[i] - .5) * 2.04 * V.hx, L = lineAt(this.cur, x), top = V.hy * 1.02;
      if (this.inn[i]) { P.ty[i] = lerp(-V.hy, L - .012, Math.pow(hv[i], .62)); P.tr[i] = .0021; P.ta[i] = .5; }
      else { P.ty[i] = lerp(L + .014, Math.max(top, L + .02), hv[i]); P.tr[i] = .0029; P.ta[i] = .55 + .4 * z1[i]; }
      P.tx[i] = x + .004 * Math.sin(this.t * (.5 + z1[i]) + z2[i] * 6);
    }
  },
  you(y) { const x = V.hx * .94; y(x, clamp(lineAt(this.cur, x), -V.hy, V.hy), .0088, 1, 30); }
};
W.market.init();

/* ───────────── 真實的四次，加上你的一次 ───────────── */
const logs = k => D.markets[k].v.map(Math.log);
const shape = v => { const a = Math.min(...v), b = Math.max(...v); return v.map(x => (x - a) / (b - a)); };
const NAMES = ['dow', 'nikkei', 'taiex', 'nasdaq'];
const shapes = Object.fromEntries(NAMES.map(k => [k, shape(logs(k))]));
/* 沒按過的人，也給一口標準的氣 */
const plain = (() => {
  const up = [0], down = []; let b = 0, tu = 0, td = 0;
  while (b < .98) { b = Math.min(1, b + .04 * .29 * (1 - .55 * b)); up.push(b); tu += .04; }
  down.push(b); while (b > 0) { b = Math.max(0, b - .04 * .42 * (.35 + b)); down.push(b); td += .04; }
  return { up, down, tu, td, top: Math.max(...up) };
})();
XI.mine = () => rec.best || plain;
const mineLine = () => {
  const m = XI.mine(), T = m.tu + m.td, n = 200;
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n * T; return (t < m.tu ? at(m.up, t / m.tu) : at(m.down, (t - m.tu) / m.td)) / m.top; });
};
W.hist = {
  cur: row(), out: row(), u: 0, i: 0, t: 0, mine: null,
  target(i) { return i ? shapes[NAMES[i - 1]] : (this.mine ||= mineLine()); },
  step(dt, c) {
    this.t += dt;
    if (c.id === 'shi') { this.i = c.i; this.u = ease(this.u, c.fr, 10, dt); }
    else { const k = this.t / 3.4; this.i = (k | 0) % 5; this.u = k % 1; }
    if (this.i === 0 && c.i === 0) this.mine = null;
    const v = this.target(this.i), hi = V.portrait ? .42 : .64;
    for (let k = 0; k < 1024; k++) {
      this.cur[k] = ease(this.cur[k], at(v, k / 1023), 6.5, dt);
      this.out[k] = .075 + hi * this.cur[k];
    }
    XI.gl.curve(2, this.out);
    if (c.on && c.id === 'shi') {
      const m = XI.mine();
      say('shi-you', rec.best ? `從吸到吐　${(m.tu + m.td).toFixed(1)} 秒` : '你還沒有吸過氣，先借你一口標準的');
    }
  },
  field(o) { set(o, 2, 2, .005, 0); },
  dots: nobody,
  you(y) { const x = (clamp(this.u, .012, .988) - .5) * 2 * V.hx; y(x, lineAt(this.out, x), .0095, 1, 40); }
};

/* ───────────── 金融：水面上是樓，水面下是債 ───────────── */
const TW = 58;
W.city = {
  up: row(), dn: row(), A: 160, Dbt: 172, bend: 0, t: 0, fall: 0, since: 9, busted: 0, rip: 1, cap: 2600, tw: [], g: new Float32Array(TW), last: 0,
  init() {
    const r = rng(77);
    for (let i = 0; i < TW; i++) {
      const u = (i + .5 + (r() - .5) * .7) / TW, e = Math.exp(-Math.pow((u - .60) / .155, 2));
      this.tw.push({ u, w: (.34 + .52 * r()) / TW, h: (.12 + .30 * r()) * .62 + e * (.16 + .62 * r() * r()), b: .02 + .9 * r() * (1.05 - .55 * e), s: r() });
    }
  },
  step(dt, c) {
    this.t += dt; this.since += dt;
    const id = c.id, play = id === 'fang';
    const lend = play ? B.hold : id === 'ting' && this.A < 1500;
    if (id === 'jie') { this.A = ease(this.A, 170, 1.4, dt); this.Dbt = ease(this.Dbt, this.A * 1.08, 1.4, dt); this.fall = 0; }
    else if (id === 'wan') { this.A = ease(this.A, 1500, 3, dt); this.Dbt = ease(this.Dbt, this.A * 1.12, 3, dt); this.fall = 0; }
    else if (this.fall > 0) {
      this.fall -= dt;
      this.A = ease(this.A, 170, 1.5, dt); this.Dbt = ease(this.Dbt, this.A * 1.06, 2.6, dt);
    } else {
      if (lend) { const d = (46 + .42 * this.A) * (1 - this.A / this.cap) * dt; this.A += d; this.Dbt += d; this.last = this.t; }
      this.Dbt += this.Dbt * (play ? .062 : .02) * dt;
      if (play && !lend && this.Dbt > this.A * 1.55 + 30) { this.fall = 4.2; this.since = 0; rec.falls++; if (c.on) XI.sound.boom(); }
    }
    this.rip = ease(this.rip, this.fall > 0 ? 3.4 : lend ? 1.5 : .8, 2, dt);
    const G = clamp(this.A / this.cap), ratio = this.Dbt / this.A;
    this.up.fill(0); this.dn.fill(0);
    for (let i = 0; i < TW; i++) {
      const q = this.tw[i], v = ss(q.b * .8 - .12, q.b * .8 + .16, G) * (.5 + .5 * Math.sqrt(G));
      this.g[i] = ease(this.g[i], v, this.fall > 0 ? 1.6 + 3 * q.s : 3.2, dt);
      const h = q.h * this.g[i], a = Math.round((q.u - q.w / 2) * 1024), b = Math.round((q.u + q.w / 2) * 1024), w = b - a;
      for (let k = Math.max(0, a); k < Math.min(1024, b); k++) {
        const e = Math.min(k - a, b - 1 - k) / w;
        let y = h;                                   // 退縮、塔尖
        if (q.s > .55 && e < .22) y *= .74; else if (q.s < .16 && e > .44) y *= 1.16;
        if (y > this.up[k]) { this.up[k] = y; this.dn[k] = y * ratio; }
      }
    }
    XI.gl.curve(4, this.up); XI.gl.curve(5, this.dn);
    this.bend = id === 'wan' ? (c.p < .31 ? .34 * ss(0, .29, c.p) : lerp(.34, 1, ss(.31, .47, c.p))) : 0;
    if (!c.on || !play) return;
    say('fang-a', fmt(this.A)); say('fang-b', fmt(this.Dbt));
    let s;
    if (this.fall > 1.6) s = '影子沉到底，樓就跟著塌。';
    else if (this.since < 9 && !lend) s = '樓沒了，債也沒了。沒了的明天，誰都要不回來。';
    else if (lend) s = B.b > .97 ? '吸不動了。' : this.A > this.cap * .62 ? '借得愈來愈多，長得愈來愈少。' : '一棟樓，一道影子，同時出現。';
    else if (this.last && this.t - this.last < 9) s = this.Dbt > this.A * 1.3 ? '要還舊的，只能再借新的。' : '你停了。影子還在往下長。';
    else s = '水面上是現在，水面下是明天。';
    say('fang-c', s);
  },
  field(o) {
    const n = V.portrait ? 4 : 3, k = ss(0, 1, this.bend), sc = lerp(1, Math.PI * V.cr / (n * V.hx), k);
    set(o, 3, V.portrait ? -.02 : -.015, this.bend, V.portrait ? lerp(.62, .4, k) : .50, this.rip, V.cx, V.cy, V.cr, sc);
  },
  dots(c) {                                          // 街上的人
    nobody(); if (this.bend > .02) return;
    P.k = 12;
    for (let i = 0; i < 260; i++) {
      const d = z1[i] < .5 ? -1 : 1, x = ((hu[i] + d * this.t * (.004 + .008 * z2[i])) % 1 + 1) % 1;
      if (Math.abs(P.x[i] - (x - .5) * 2 * V.hx) > .3) P.x[i] = (x - .5) * 2 * V.hx;
      P.tx[i] = (x - .5) * 2 * V.hx; P.ty[i] = (V.portrait ? -.02 : -.015) + .0034; P.tr[i] = .0018; P.ta[i] = .8;
    }
  },
  you(y) {
    const w = V.portrait ? -.02 : -.015, k = ss(0, 1, this.bend);
    y(lerp(0, V.cx, k), lerp(w, V.cy + V.cr, k) + .012, .0088, 1, 12);
  }
};
W.city.init();

/* ───────────── 複利：單位一直不夠用 ───────────── */
/* 公克的對數。人類挖出的黃金約 21.6 萬噸；地球、太陽、銀河系為質量 */
const GOLD = [[0, '一克'], [4.85, '一個人那麼重'], [11.33, '<b>人類挖出過的</b><b>全部黃金</b>'], [27.78, '一顆地球'], [33.3, '一顆太陽'], [45.48, '一個銀河系'], [53.45, '<b>一億個</b><b>銀河系</b>']];
W.gold = {
  R: .02, a: 0,
  step(dt, c) {
    const F = full();
    if (c.id === 'fuli') {
      const p = ss(0, 1, clamp(c.p * 1.08)) * .35 + clamp(c.p * 1.08) * .65, year = Math.round(lerp(-500, 2026, p));
      const n = year < 1 ? year + 500 : year + 499, lg = n * Math.log10(1.05);
      let k = 0; while (k + 1 < GOLD.length && lg >= GOLD[k + 1][0]) k++;
      const a = GOLD[k][0], b = k + 1 < GOLD.length ? GOLD[k + 1][0] : 60, q = clamp((lg - a) / (b - a));
      // 每長到一個新的尺度，鏡頭就退遠一次
      const want = k === GOLD.length - 1 ? F : q < .16 && k ? lerp(F, .02, ss(0, .16, q)) : lerp(.02, F, Math.pow((q - (k ? .16 : 0)) / (k ? .84 : 1), 3));
      this.R = ease(this.R, want, 16, dt);
      if (c.on) {
        const Y = Math.max(1, Math.abs(year));
        say('fuli-y', year < 1 ? `西元前 ${Y} 年` : `西元 ${Y} 年`); say('fuli-m', GOLD[k][1]);
        if (k !== this.a) { this.a = k; XI.sound.bell(k); }
      }
    } else this.R = ease(this.R, F * Math.pow(1 - ss(.30, .56, c.p), 2) - .01, 9, dt);
  },
  field(o) { set(o, 1, V.portrait ? 0 : V.hx * .3, V.portrait ? -V.hy * .3 : 0, this.R, .1); },
  dots: nobody,
  you(y) { y(V.portrait ? 0 : V.hx * .3, V.portrait ? -V.hy * .3 : 0, .0095, 1, 9); }
};

/* ───────────── 國家：公平交易（yard-sale model）加上一雙手 ───────────── */
const M = I.touch ? 150 : 200, wl = new Float64Array(M), nx = new Float32Array(M), ny = new Float32Array(M), nr = new Float32Array(M);
W.nation = {
  yr: 0, wall: 0, crack: 0, seed: .37, dead: 0, G: 1 / M, why: '', r: rng(9), t: 0, touched: false, hand: false,
  init() {
    wl.fill(1); this.yr = 0; this.wall = 0; this.G = 1 / M;
    for (let i = 0; i < M; i++) { const a = i * 2.39996, q = Math.sqrt((i + .5) / M) * .86; nx[i] = Math.cos(a) * q; ny[i] = Math.sin(a) * q; }
  },
  near(y) {
    if (y > 320) return '比唐還久。';
    let best = D.spans[0]; for (const s of D.spans) if (Math.abs(s[1] - y) < Math.abs(best[1] - y)) best = s;
    return `和${best[0]}差不多。`;
  },
  end(why, c) {
    this.dead = 5.2; this.why = why;
    if (c.id === 'guo') rec.years = Math.max(rec.years, Math.round(this.yr));
    if (c.on) XI.sound.boom();
  },
  step(dt, c) {
    this.t += dt;
    const { r } = this, id = c.id, live = id !== 'wanb';
    if (id === 'yu') this.hand = this.G > .055 ? true : this.G < .022 ? false : this.hand;
    const hold = id === 'guo' ? B.hold : id === 'yu' && this.hand;
    if (!live) { if (this.yr) this.init(); this.dead = 0; this.crack = ease(this.crack, 0, 4, dt); }
    else if (this.dead > 0) {
      this.dead -= dt; this.crack = ease(this.crack, 1.15, 3, dt);
      if (this.dead <= 0) { this.init(); this.seed = (this.seed * 7.31 + .17) % 1; }
    } else {
      this.yr += dt * 9;
      // 每一次交易：賭注是較窮那個人財產的一部分，輸贏各半
      let n = M * 75 * dt; n = (n | 0) + (r() < n % 1);
      while (n--) {
        const i = r() * M | 0, j = r() * M | 0; if (i === j) continue;
        const d = .22 * Math.min(wl[i], wl[j]) * (r() < .5 ? 1 : -1); wl[i] += d; wl[j] -= d;
      }
      if (hold) { const k = 1 - Math.exp(-.8 * dt); for (let i = 0; i < M; i++) wl[i] += (1 - wl[i]) * k; this.touched = true; }
      let m = 0; for (let i = 0; i < M; i++) if (wl[i] > m) m = wl[i];
      this.G = m / M;
      // 手伸得愈久，牆愈厚；年紀愈大，牆愈退不掉
      this.wall = hold ? Math.min(1, this.wall + .17 * dt) : this.wall * Math.exp(-dt * .34 * Math.exp(-this.yr / 120));
      if (id === 'yu') this.wall = Math.min(this.wall, .35);
      this.crack = ease(this.crack, ss(.13, .32, this.G) * .72, 3, dt);
      if (id === 'guo') { if (this.G > .33) this.end('rich', c); else if (this.wall > .82) this.end('wall', c); }
    }
    const Ri = this.Ri = V.cr * .86 * (1 - .4 * this.wall), k = Math.sqrt(.36 / M);
    for (let i = 0; i < M; i++) nr[i] = ease(nr[i], k * Math.sqrt(wl[i]) * V.cr * .86, 6, dt);
    if (this.dead > 0) for (let i = 0; i < M; i++) { const q = 1 + dt * (.55 + z1[i] * 1.1); nx[i] *= q; ny[i] *= q; }
    else {
      const u = V.cr * .86;
      let bx = 0, by = 0, ox = 0, oy = 0;                    // 碗心有字的時候，人往兩邊讓
      if (id === 'yu') {
        const e = (this.q ||= document.querySelector('#yu .jing')).getBoundingClientRect();
        ox = (XI.toX(e.left + e.width / 2) - V.cx) / u; oy = (XI.toY(e.top + e.height / 2) - V.cy) / u;
        bx = (e.width / 2 / V.S + .014) / u; by = (e.height / 2 / V.S + .014) / u;
      }
      for (let i = 0; i < M; i++) {
        nx[i] += dt * .05 * Math.sin(this.t * .7 + z1[i] * 40); ny[i] += dt * .05 * Math.cos(this.t * .6 + z2[i] * 40);
        const ri = nr[i] / u + .006;
        for (let j = i + 1; j < M; j++) {
          const dx = nx[i] - nx[j], dy = ny[i] - ny[j], s = ri + nr[j] / u + .006, d2 = dx * dx + dy * dy;
          if (d2 < s * s && d2 > 1e-9) {
            const d = Math.sqrt(d2), o = (s - d) / d * .5, m = nr[j] / (nr[i] + nr[j] + 1e-9);
            nx[i] += dx * o * m * 1.6; ny[i] += dy * o * m * 1.6; nx[j] -= dx * o * (1 - m) * 1.6; ny[j] -= dy * o * (1 - m) * 1.6;
          }
        }
        const ex = nx[i] - ox, out = bx + ri - Math.abs(ex);
        if (bx && out > 0 && Math.abs(ny[i] - oy) < by + ri) nx[i] += (ex < 0 ? -out : out) * .3;
        const q = Math.hypot(nx[i], ny[i]), lim = Math.max(.02, Ri / u - ri - .03);
        if (q > lim) { nx[i] *= lim / q; ny[i] *= lim / q; }
      }
    }
    if (!c.on || id !== 'guo') return;
    const sp = Math.pow(1 - .4 * this.wall, 2);
    say('guo-y', String(Math.round(this.yr))); say('guo-g', (this.G * 100).toFixed(this.G < .1 ? 1 : 0)); say('guo-k', String(Math.round(sp * 100)));
    let s;
    if (this.dead > 0) s = (this.why === 'rich' ? '碗從裡面撐破了。' : '碗壁太厚，裡面的人沒有氣了。') + `<br>撐了 ${Math.round(this.yr)} 年，${this.near(this.yr)}`;
    else if (hold) s = sp < .7 ? '太緊了。裡面快要沒有地方。' : '高的變矮，低的變高。每伸一次手，碗壁也厚一點。';
    else if (this.G > .15) s = '碗壁開始裂了。';
    else if (this.G > .045) s = '沒有人作弊。可是已經有人愈來愈大。';
    else if (this.touched && this.yr > 12) s = this.yr > 150 ? '年紀大了，伸過的手，愈來愈收不回來。' : '放手的時候，他們自己長。';
    else s = '碗裡每個人，一開始擁有的一樣多。他們互相交易，每次都像擲硬幣，公平得不能再公平。';
    say('guo-c', s);
  },
  cue() { return this.wall; },
  field(o) {
    const b = .5 + .5 * XI.amb(this.t, .7);
    set(o, 4, V.cx, V.cy, this.Ri * (1 + .012 * b), V.cr * (1.01 + .012 * b), .8, this.crack, this.seed, 1);
  },
  dots(c) {
    nobody(); if (c.id === 'wanb') { P.k = 5; for (let i = 0; i < M; i++) { P.tx[i] = V.cx + nx[i] * V.cr * .86; P.ty[i] = V.cy + ny[i] * V.cr * .86; P.tr[i] = .003; } return; }
    P.k = 16; const u = V.cr * .86, a = this.dead > 0 ? clamp(this.dead - 2.6) : 1;
    for (let i = 0; i < M; i++) { P.tx[i] = V.cx + nx[i] * u; P.ty[i] = V.cy + ny[i] * u; P.tr[i] = Math.max(.0011, nr[i]); P.ta[i] = i ? a : 0; }
  },
  you(y) {
    const u = V.cr * .86, w = W.nation; if (w.Ri === undefined) return y(V.cx, V.cy, .009, 0, 9);
    y(V.cx + nx[0] * u, V.cy + ny[0] * u, Math.max(.0045, nr[0]), w.on ? (w.dead > 0 ? clamp(w.dead - 2.6) : 1) : 0, 16);
  }
};
W.nation.init();

W.paper = { step() {}, field(o) { set(o, 0, .5); }, dots: nobody, you(y) { y(V.cx, V.cy, .009, 0, 5); } };
W.night = { step() {}, field(o) { set(o, 0, -.5); }, dots: nobody, you(y) { y(V.cx, V.cy, .009, 0, 5); } };

/* ───────────── 四層一起 ───────────── */
const RB = [.21, .46, .73, 1], RT = [2.4, 6, 13, 27], AMP = [.10, .075, .05, .035];
W.nest = {
  R: RB.map(r => r * .4), ph: [0, 2, 4, 1], am: [...AMP], fz: [0, 0, 0, 0], s: F(), hold: 0, after: 9, t: 0, fl: 0, best: 0,
  init() { for (let i = 0; i < N; i++) this.s[i] = z2[i]; },
  step(dt, c) {
    this.t += dt; const id = c.id, u = V.cr * 1.1, foc = id === 'si' ? c.i - 1 : -1;
    const held = id === 'bing' && B.hold;
    if (held) { this.hold += dt; this.after = 0; rec.held = Math.max(rec.held, this.hold); this.best = this.hold; }
    else { this.after += dt; this.hold = 0; }
    const at4 = [0, 2.6, 5.4, 8.4];
    for (let j = 0; j < 4; j++) {
      const J = [1, 2, 0, 3][j];                    // 價格先停，再來銀行，再來人，最後國家
      this.fz[J] = ease(this.fz[J], held && this.hold > at4[j] ? 1 : 0, held ? 2.2 : 3, dt);
    }
    for (let j = 0; j < 4; j++) {
      this.ph[j] = (this.ph[j] + dt * TAU / RT[j] * (1 - this.fz[j])) % TAU;
      this.am[j] = ease(this.am[j], foc < 0 ? AMP[j] : foc === j ? [.26, .16, .10, .07][j] : .012, 3, dt);
      const shrink = 1 - this.fz[j] * [.55, .26, .16, .08][j];
      this.R[j] = ease(this.R[j], RB[j] * u * (1 + this.am[j] * Math.sin(this.ph[j])) * shrink, 9, dt);
    }
    this.flow = id === 'liu' || id === 'bing';
    this.fl = ease(this.fl, this.flow ? 1 - .98 * Math.min(1, this.hold * .9) * (held ? 1 : 0) : 0, held ? 4 : 1.6, dt);
    if (id === 'si' || id === 'wang') {
      const L = this.lab ||= [...$('ringlab').children];
      for (let j = 0; j < 4; j++) {
        const q = j ? (this.R[j - 1] + this.R[j]) / 2 : 0;
        L[j].style.transform = `translate(${V.W / 2 + V.cx * V.S}px,${V.H / 2 - (V.cy + q) * V.S}px)`;
        L[j].style.opacity = foc < 0 || foc === j ? 1 : .34;
      }
    }
    if (!c.on || id !== 'bing') return;
    const h = this.hold;
    const [a, b] = held
      ? h < 2.6 ? ['先停的是價格。', '想賣的人還在，只是沒有人願意當下一個人。']
        : h < 5.4 ? ['再來是銀行。', '錢一塊都沒少，只是沒有人敢借給別人。']
        : h < 8.4 ? ['然後是你家樓下。', '麵包店等麵粉，麵粉廠等貸款，貸款等明天。']
        : ['<b>最後只剩國家，</b><b>還在呼吸。</b>', '它拿得出來的，也只是一句「相信我」。']
      : this.best > .8 && this.after < 60
        ? ['呼。', this.best < 5.4 ? '才停一下。試試看，能停多久。' : '你看，樓沒有少，麥子沒有少，人也沒有少。少掉的，只有相信。']
        : ['<b>假裝全世界，</b><b>都不再相信</b><b>下一秒。</b>', ''];
    say('bing-c', a); say('bing-t', b);
  },
  cue() { return clamp(this.hold / 8.4); },
  field(o) { set(o, 5, V.cx, V.cy, .010 * (1 - this.fz[0]), 0, ...this.R); },
  dots(c) {
    if (this.fl < .004 && !this.flow) return nobody();
    P.k = 60; const n = Math.min(N, 1500), R = this.R[3], br = Math.sin(this.t * TAU / 5.4), dt = c.dt, s = this.s;
    const go = .035 + .20 * Math.max(0, br), come = .035 + .20 * Math.max(0, -br), f = this.fl;
    for (let i = 0; i < N; i++) {
      if (i >= n) { P.ta[i] = 0; continue; }
      const out = i & 1; s[i] += dt * f * (out ? go : come) * (.75 + .5 * z1[i]);
      if (s[i] > 1) { s[i] -= 1; }
      const q = out ? s[i] : 1 - s[i], a = hu[i] * TAU + (out ? 1 : -1) * q * 1.1, rad = R * (.09 + .89 * Math.pow(q, .75));
      const x = V.cx + Math.cos(a) * rad, y = V.cy + Math.sin(a) * rad;
      if (Math.abs(P.x[i] - x) + Math.abs(P.y[i] - y) > .25) { P.x[i] = x; P.y[i] = y; }
      P.tx[i] = x; P.ty[i] = y; P.tr[i] = out ? .0021 : .0044;
      P.ta[i] = Math.min(1, 9 * s[i], 9 * (1 - s[i])) * (this.flow ? 1 : f) * (.9 - .55 * this.fz[0]);
    }
  },
  you(y, c) { y(V.cx, V.cy, c.id === 'si' || c.id === 'wang' ? 0 : .0095, c.id === 'si' || c.id === 'wang' ? 0 : 1, 9); }
};
W.nest.init();

/* ───────────── 沒有人：可激發介質 ───────────── */
W.wave = {
  st: new Float32Array(12), q: [], t: 0, up: false, idle: 0, lx: 0, ly: 0, r: rng(31),
  seed(x, y, a) { this.q.push([this.t, x, y, .07, 2 + a]); },
  step(dt, c) {
    if (!XI.gl.sim) return;
    if (!this.up) { this.up = true; XI.gl.simReset(); this.q = []; this.seed(.70, .60, .6); this.seed(.24, .30, 2.5); this.seed(.52, .86, 4.2); }
    this.t += dt; this.idle += dt;
    const { st, q } = this; st.fill(0); let k = 0;
    for (let i = 0; i < q.length && k < 2; i++) if (q[i][0] <= this.t) { st.set(q[i].slice(1), 4 * k++); if (this.t - q[i][0] > .07) q.splice(i--, 1); }
    const uv = [I.x / (2 * V.hx) + .5, I.y / (2 * V.hy) + .5];
    if (c.id === 'lun' && c.on && I.down) {
      if (!this.drag) { this.drag = true; rec.ideas++; [this.lx, this.ly] = uv; XI.sound.bell(rec.ideas % 5); }
      this.lx = ease(this.lx, uv[0], 22, dt); this.ly = ease(this.ly, uv[1], 22, dt);
      st.set([this.lx, this.ly, .017, 1], 8); this.idle = 0;
    } else if (this.drag) { this.drag = false; this.seed(this.lx, this.ly, this.r() * TAU); }
    if (this.idle > 30) { this.idle = 0; this.seed(.15 + .7 * this.r(), .15 + .7 * this.r(), this.r() * TAU); }
    XI.gl.simStep(Math.min(9, Math.max(2, Math.round(dt * 470))), .7, st);
    if (c.on && c.id === 'lun') say('lun-c', I.down ? '傳出去了。' : rec.ideas ? '那個念頭已經不是你的了。它自己會走，會散，會再回來。' : '');
  },
  cue() { return I.down ? 1 : 0; },
  field(o) { XI.gl.sim ? set(o, 6, 1) : set(o, 0, -.5); },
  dots: nobody,
  you(y, c) { const on = c.id === 'lun' && !I.touch || I.down; y(I.x, I.y, .0095, on && c.id === 'lun' ? 1 : 0, 26); }
};

/* ───────────── 太極：把時間捲起來 ───────────── */
const fish = (v, pk) => {                            // 左半：正在長大的貪；右半：正在長大的懼
  const n = v.length, top = v[pk], a = v[0], z = Math.min(...v.slice(pk)), L = row(), Rr = row();
  const lv = v.slice(0, pk + 1), rv = v.slice(pk);
  for (let i = 0; i < 1024; i++) {
    const u = i / 1023;
    L[i] = clamp((at(lv, u) - a) / (top - a)); Rr[i] = clamp((top - at(rv, u)) / (top - z));
  }
  return { L, R: Rr, pk: pk / (n - 1) };
};
const fishes = Object.fromEntries(NAMES.map(k => [k, fish(logs(k), D.markets[k].peak)]));
const mineFish = () => { const v = mineLine(), m = XI.mine(); return fish(v, clamp(Math.round(m.tu / (m.tu + m.td) * (v.length - 1)), 4, v.length - 5)); };
W.taiji = {
  L: Float32Array.from(fishes.dow.L), Rr: Float32Array.from(fishes.dow.R), pk: fishes.dow.pk, k: 1, rot: 0, u: 0, t: 0, eye: 1, who: '', cx: 0, cy: 0, H: .37, wd: 1,
  step(dt, c) {
    this.t += dt; const id = c.id, key = id === 'fish' ? ['nikkei', 'taiex', 'nasdaq', 'you'][c.i] : id === 'man' ? 'you' : 'dow';
    if (key !== this.who) { this.who = key; this.to = key === 'you' ? mineFish() : fishes[key]; }
    const { L, Rr, to } = this, e = 1 - Math.exp(-5 * dt);
    for (let i = 0; i < 1024; i++) { L[i] += (to.L[i] - L[i]) * e; Rr[i] += (to.R[i] - Rr[i]) * e; }
    this.pk += (to.pk - this.pk) * e;
    XI.gl.curve(6, L); XI.gl.curve(7, Rr);
    const q = c.p * 5;
    const flat = id === 'tu' ? ss(1.05, 1.95, q) - ss(4.05, 4.9, q) : 0;
    this.k = 1 - flat; if (this.k > .9985) this.k = 1;
    const cl = this.k === 1 && id !== 'tu';
    this.rot = cl ? this.rot + dt * .022 : ease(this.rot, Math.round(this.rot), 9, dt);
    this.eye = ease(this.eye, this.k === 1 ? 1 : 0, this.k === 1 ? 5 : 24, dt);
    this.cx = lerp(0, V.cx, this.k); this.cy = lerp(V.portrait ? -V.hy * .22 : -.215, V.cy, this.k);
    this.H = lerp(V.portrait ? .5 : .40, V.cr, this.k); this.wd = 2 * V.hx * .872;
    this.u = id === 'tu' && this.k < 1 ? clamp((q - 1.6) / 2.2) : (this.t / 14) % 1;
    if (id !== 'tu') return;
    const show = c.i === 3 && this.k < .02, y = V.H / 2 - (this.cy - .5 * this.H - .045) * V.S;
    for (const [el, u] of [[$('ax-a'), this.pk / 2], [$('ax-b'), (1 + this.pk) / 2]]) {
      el.classList.toggle('on', show); el.style.transform = `translate(calc(${V.W / 2 + (u - .5) * this.wd * V.S}px - 50%),${y - 8}px)`;
    }
  },
  field(o) { set(o, 7, this.cx, this.cy, this.H, this.k, this.pk, this.wd, this.rot % 1, this.eye); },
  dots: nobody,
  you(y) {
    const { k, H, u, pk } = this, K = Math.max(k, .0015), len = lerp(this.wd, TAU * H, k), R = len / (TAU * K);
    const by = this.cy - lerp(.5 * H, H, k), a = (u - .5 - (k === 1 ? this.rot % 1 : 0)) * len / R;
    const d = H * (u < pk ? at(this.L, u / pk) : at(this.Rr, (u - pk) / (1 - pk)));
    y(this.cx + (R - d) * Math.sin(a), by + R - (R - d) * Math.cos(a), .0095, 1, 30);
  }
};

/* ───────────── 守中 ───────────── */
W.hub = {
  z: .8, r: .4, t: 0, still: 0, was: false,
  step(dt, c) {
    this.t += dt;
    const moved = I.moved && (!I.touch || I.down), r = moved ? Math.hypot(I.x, I.y) : c.id === 'guan' ? .02 + .55 * (.5 - .5 * Math.cos(this.t * .5)) : .34;
    this.r = ease(this.r, c.id === 'guan' && !I.down ? .02 + .6 * (.5 - .5 * Math.cos(this.t * .45)) : r, 7, dt);
    this.loud = ss(.02, .17, this.r) * (1 - .9 * ss(.36, .74, this.r));
    this.z = ease(this.z, this.loud * 1.15, 3.2, dt);
    this.still = this.r < .075 && c.id === 'zhong' ? this.still + dt : 0;
    if (!c.on || c.id !== 'zhong') return;
    if (this.still > .5 && !this.was) { this.was = true; XI.sound.bell(0); }
    if (!this.still) this.was = false;
    say('hub-s', this.still > .5 ? '<b>外面一樣在轉。</b><b>這裡是靜的。</b>'
      : !moved ? I.touch ? '把手指按到正中央' : '把游標移到正中央'
      : this.r > .56 ? '遠到看得見整個輪子，也是靜的。'
      : '再往中間一點');
  },
  field(o) { set(o, 8, 0, 0, this.z, V.S < 520 ? .9 : 1.15, .074); },
  dots: nobody,
  you(y, c) { const f = c.id === 'zhong' && I.moved && (!I.touch || I.down); y(f ? I.x : 0, f ? I.y : 0, .0095, 1, f ? 30 : 5); }
};

W.end = {
  R: .05,
  at: () => V.portrait ? [-V.hx * .3, V.hy * .46] : [V.hx * .52, -.17],
  step(dt, c) { this.R = ease(this.R, B.b > .01 ? lerp(.05, full() * 1.4, Math.pow(B.b, 1.3)) : .045 + .075 * XI.amb(c.t), 9, dt); },
  field(o) { set(o, 1, ...this.at(), this.R, .16); },
  dots: nobody,
  you(y) { y(...this.at(), .0095, 1, 9); }
};

XI.worldOf = {
  breath: 'breath', still: 'still', lung: 'lung', chests: 'chests', zoom: 'crowd', sync: 'crowd', sum: 'crowd', line: 'market', game: 'market', hist: 'hist',
  city: 'city', gold: 'gold', bend: 'city', bowl: 'nation', nation: 'nation', paper: 'paper', nest: 'nest', flow: 'nest', held: 'nest', night: 'night', void: 'night',
  wave0: 'wave', wave: 'wave', taiji: 'taiji', taiji1: 'taiji', fishes: 'taiji', fishyou: 'taiji', hub: 'hub', hub1: 'hub', end: 'end'
};
})();
