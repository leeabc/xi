/* 捲動、步進、交接、收尾 */
(() => {
const { clamp, ss, ease } = XI.u;
const V = XI.view, I = XI.input, B = XI.breath, W = XI.worlds, G = XI.gl, S = XI.sound, P = XI.points, rec = XI.rec, D = XI.data;
const $ = id => document.getElementById(id), born = performance.now();

for (const e of document.querySelectorAll('.tx p:not(:has(button)),.steps p,.cap2,.note')) e.innerHTML = XI.brk(e.innerHTML);

/* ── 靜態圖 ── */
$('g-zi').setAttribute('d', XI.glyph.zi); $('g-xin').setAttribute('d', XI.glyph.xin);

function arcs() {
  const w = V.portrait ? 560 : 1240, fs = V.portrait ? 17 : 14, a = -221, z = 1912, X = y => (y - a) / (z - a) * (w - 4) + 2, mid = w * .165, ph = w * .115;
  let s = `<line x1="0" x2="${w}" y1="${mid}" y2="${mid}" stroke="#fff" stroke-width="1"/>`;
  for (const [n, p, q, one] of D.dynasties) {
    const x1 = X(p), x2 = X(q), d = q - p - (p < 0 && q > 0 ? 1 : 0), h = Math.max(5, d / 289 * ph), k = one ? -1 : 1, c = (x1 + x2) / 2;
    s += `<path d="M${x1} ${mid}A${(x2 - x1) / 2} ${h} 0 0 ${one ? 1 : 0} ${x2} ${mid}Z" fill="${one ? '#fff' : 'none'}" stroke="#fff" stroke-width="1.6"/>`;
    if (V.portrait && x2 - x1 < 34) continue;
    const at = p === a ? `x="${x2 - 3}" text-anchor="end"` : `x="${c}" text-anchor="middle"`;
    s += `<text ${at} y="${mid + k * (h + 9) + (one ? -fs * 1.25 : fs)}" font-size="${fs}">${n.replace('東晉、', '')}</text>`
      + `<text ${at} y="${mid + k * (h + 9) + (one ? 0 : fs * 2.25)}" font-size="${fs * .92}">${d}</text>`;
  }
  $('arcs').innerHTML = `<svg viewBox="0 ${mid - ph - fs * 3} ${w} ${ph * 2 + fs * 6.4}">${s}</svg>`;
}
function debt() {
  const w = 600, h = 430, x = i => 8 + i / 59 * (w - 118), y = v => h - 46 - (v - 55) / 55 * (h - 80);
  const ln = (v, sw) => `<polyline fill="none" stroke="#fff" stroke-width="${sw}" stroke-linejoin="round" points="${v.map((q, i) => `${x(i).toFixed(1)},${y(q).toFixed(1)}`).join(' ')}"/>`;
  const H = D.household, Q = D.government, c = 11, e = 59;
  const dot = (i, v) => `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="#fff"/>`;
  $('debt').innerHTML = `<svg viewBox="0 0 ${w} ${h}">
    <line x1="${x(c)}" x2="${x(c)}" y1="14" y2="${h - 40}" stroke="#fff" stroke-width="1" stroke-dasharray="2 6"/>
    ${ln(H, 2.5)}${ln(Q, 5)}${dot(c, H[c])}${dot(e, H[e])}${dot(c, Q[c])}${dot(e, Q[e])}
    <text x="${x(c) + 12}" y="${y(H[c]) - 12}" font-size="17">${Math.round(H[c])}%</text><text x="${x(c) + 12}" y="${y(Q[c]) + 24}" font-size="17">${Math.round(Q[c])}%</text>
    <text x="${x(e) + 14}" y="${y(H[e]) - 2}" font-size="20">家庭</text><text x="${x(e) + 14}" y="${y(H[e]) + 21}" font-size="17">${Math.round(H[e])}%</text>
    <text x="${x(e) + 14}" y="${y(Q[e]) - 2}" font-size="20">國家</text><text x="${x(e) + 14}" y="${y(Q[e]) + 21}" font-size="17">${Math.round(Q[e])}%</text>
    <text x="8" y="${h - 14}" font-size="15">2005</text><text x="${x(c)}" y="${h - 14}" font-size="15" text-anchor="middle">2007 年底</text><text x="${x(e)}" y="${h - 14}" font-size="15" text-anchor="end">2019　占 GDP</text></svg>`;
}

/* ── 分節 ── */
let ch = '', chN = -1;
const secs = [...document.querySelectorAll('.sec')].map(el => {
  if (el.dataset.ch) { ch = el.dataset.ch; chN++; }
  return {
    el, id: el.id, w: W[XI.worldOf[el.dataset.f]], pinned: el.classList.contains('pinned'), ch, chN, top: 0, h: 0,
    steps: [...el.querySelectorAll('.steps')].map(s => [...s.children]), calm: [...el.querySelectorAll('[data-calm]')], cue: el.querySelector('.cue i'),
    c: { id: el.id, p: 0, i: 0, fr: 0, on: false, t: 0, dt: 0 }
  };
});
const chapters = secs.filter(s => s.el.dataset.ch);
$('nav').append(...chapters.map(s => {
  const a = document.createElement('a'); a.href = '#' + s.id; a.textContent = s.el.dataset.ch;
  a.onclick = e => { e.preventDefault(); menu(false); go(s); }; return s.link = a;
}));
const go = s => { scrollTo({ top: s.top + 1, behavior: 'instant' }); };
const menu = open => { $('nav').hidden = !open; $('moon').setAttribute('aria-expanded', open); $('moon').setAttribute('aria-label', open ? '關閉目錄' : '目錄'); if (open) (chapters.find(s => s.link.ariaCurrent) || chapters[0]).link.focus({ preventScroll: true }); };
$('moon').onclick = () => menu($('nav').hidden);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('nav').hidden) { menu(false); $('moon').focus(); } });
$('snd').onclick = () => { const on = !S.on; $('snd').setAttribute('aria-pressed', on); $('snd').firstElementChild.textContent = on ? '有聲' : '無聲'; S.start(); S.toggle(on); };
$('again').onclick = () => { scrollTo({ top: 0, behavior: 'instant' }); W.breath.went = false; W.breath.idle = 0; };
XI.onfirst = () => S.start();

let wide = null, vw = 0, heads = [];
function measure() {
  // 手機網址列收合只改高度，不值得重算整頁
  XI.layout(); G.resize();
  if (wide !== V.portrait) { wide = V.portrait; arcs(); debt(); if (W.wave.up) W.wave.up = false; }
  if (vw !== V.W) { vw = V.W; W.wave.up = false; }
  for (const s of secs) { s.top = s.el.offsetTop; s.h = s.el.offsetHeight; }
  heads = [[$('where').getBoundingClientRect().left, $('where').getBoundingClientRect().left + 90], [$('snd').getBoundingClientRect().left, $('moon').getBoundingClientRect().right]];
}
addEventListener('resize', measure);
new ResizeObserver(measure).observe($('main'));

/* ── 每一步 ── */
const CI = ['氣', '息', '消', '利', '生', '不'];
let ciT = 0;
function onstep(s, i) {
  if (s.id === 'ci') { const e = $('ci-a'); e.classList.add('out'); clearTimeout(ciT); ciT = setTimeout(() => { e.textContent = CI[i]; e.classList.remove('out'); }, 230); }
  if (s.id === 'fish' && i === 3) { const m = XI.mine(), n = v => XI.han(Math.max(1, Math.round(v))); XI.say('fish-you', rec.best ? `<b>白${n(m.tu)}秒，</b><b>黑${n(m.td)}秒。</b>` : '<b>一口氣。</b>'); }
  S.bell(i, .03);
}
function progress(s, y, dt, t) {
  const c = s.c, q = s.pinned ? (y - s.top) / (s.h - V.H) : (y + V.H - s.top) / (s.h + V.H);
  c.p = clamp(q); c.dt = dt; c.t = t;
  for (const kids of s.steps) {
    const n = kids.length, f = Math.min(c.p * n, n - 1e-4), i = f | 0;
    c.fr = f - i;
    if (kids.cur !== i) { const was = kids.cur; kids.cur = i; kids.forEach((k, j) => k.classList.toggle('on', j === i)); c.i = i; if (kids === s.steps[0] && was !== undefined) onstep(s, i); }
  }
}

/* ── 收尾：你的一圈 ── */
const span = s => s < 60 ? `${Math.round(s)} 秒` : `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒`;
function lines() {
  const n = rec.breaths.length, o = [];
  if (!n) return ['你一口氣都沒有按。', '那也是一種答案。'];
  o.push(`你在這裡吸了 ${n} 口氣，最長的一口 ${rec.longest.toFixed(1)} 秒。`);
  if (rec.tops) o.push(`你把市場買到沒有下一個人，${rec.tops === 1 ? '一' : rec.tops === 2 ? '兩' : XI.han(rec.tops)}次。`);
  if (rec.years) o.push(`你的國家最久撐了 ${rec.years} 年，${W.nation.near(rec.years)}`);
  if (rec.falls) o.push(`你停止放款，城就塌了 ${rec.falls} 次。`);
  if (rec.held > .8) o.push(`你讓全世界停了 ${rec.held.toFixed(1)} 秒。`);
  if (rec.ideas) o.push(`你丟進 ${rec.ideas} 個念頭，沒有一個還是你的。`);
  return o;
}
/* 時間繞成一圈，離圓心愈遠，那一刻吸得愈滿 */
function ring(g, cx, cy, R) {
  const pts = [], list = rec.breaths.length ? rec.breaths : [XI.mine()];
  for (const b of list) { for (const v of b.up) pts.push(v); for (const v of b.down) pts.push(v); pts.push(0); }
  const n = pts.length, mx = Math.max(...pts), r = v => R * (.2 + .78 * Math.pow(v / mx, .85)), A = i => i / n * Math.PI * 2 - Math.PI / 2;
  g.beginPath(); for (let i = 0; i < n; i++) g.lineTo(cx + Math.cos(A(i)) * r(pts[i]), cy + Math.sin(A(i)) * r(pts[i]));
  g.closePath(); g.arc(cx, cy, R * .185, 0, Math.PI * 2, true); g.fill('evenodd');
  g.save(); g.fillStyle = '#ff461f'; g.beginPath(); g.arc(cx, cy, R * .026, 0, Math.PI * 2); g.fill(); g.restore();
}
function ending() {
  $('log').replaceChildren(...lines().map(t => { const li = document.createElement('li'); li.innerHTML = XI.brk(t); return li; }));
  XI.say('ji-p', (rec.breaths.length ? '這一頁裡每一次漲和跌，都是你的手。' : '這裡先放一口標準的氣。') + `你待了 ${span((performance.now() - born) / 1000)}。`);
  const g = $('you').getContext('2d'); g.clearRect(0, 0, 1000, 1000); g.fillStyle = '#fff'; ring(g, 500, 500, 490);
}
$('save').onclick = () => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1200; c.height = 1600;
  g.fillStyle = '#080607'; g.fillRect(0, 0, 1200, 1600); g.fillStyle = '#efefec'; ring(g, 600, 640, 480);
  g.font = '900 150px "Xi Ming",serif'; g.fillText('息', 96, 1440);
  g.font = '500 27px "Xi Hei",sans-serif'; const L = lines(); L.slice(0, 5).forEach((t, i) => g.fillText(t, 300, 1322 + i * 46));
  // 同步轉檔：分享面板只能在點擊的當下叫出來
  const d = new Date(), name = `息-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.png`;
  const file = new File([Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), q => q.charCodeAt(0))], name, { type: 'image/png' });
  const down = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  if (I.touch && navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] }).catch(e => e.name === 'AbortError' || down()); else down();
};

/* ── 主迴圈 ── */
const mk = () => ({ t: 0, v: new Float32Array(12) }), oa = mk(), ob = mk(), you = new Float32Array(4), Y = { x: 0, y: 0, r: 0, a: 0 };
const put = (x, y, r, a, k) => { put.x = x; put.y = y; put.r = r; put.a = a; put.k = k; };
const calm = new Float32Array(16), pol = new Float32Array(4), draw = { a: oa.v, b: ob.v, ta: 0, tb: 0, m: 0, t: 0, calm, pol, you, ss: false };
let last = 0, T = 0, now = -1, pb = 0, slow = 0, cnt = 0, lag = 0, wasHeld = false;

function frame(ts) {
  requestAnimationFrame(frame);
  const raw = (ts - last) / 1000, dt = clamp(raw, .001, .05); last = ts; T += dt;
  const y = scrollY, H = V.H, n = secs.length;
  let i = 0; while (i + 1 < n && secs[i + 1].top <= y + H * .5) i++;
  const cur = secs[i], edge = s => clamp((y + H * .86 - s.top) / (H * .72));
  let a = cur, b = cur, m = 0;
  if (i + 1 < n && edge(secs[i + 1]) > 0) { b = secs[i + 1]; m = edge(b); }
  else if (i && edge(cur) < 1) { a = secs[i - 1]; m = edge(cur); }
  progress(a, y, dt, T); if (b !== a) progress(b, y, dt, T);
  if (a.w === b.w) { a = b = cur; m = 0; }

  if (now !== i) {
    now = i; for (const s of secs) { s.c.on = s === cur; s.el.classList.toggle('on', s === cur); }
    $('where').textContent = i && !cur.el.querySelector('.ch') ? cur.ch : '';
    if (I.moved) ring0(cur.cue);
    I.grab = cur.id === 'lun' || cur.id === 'zhong' ? 2 : cur.cue || cur.id === 'breath' ? 1 : 0;
    for (const s of chapters) s.chN === cur.chN ? s.link.setAttribute('aria-current', 'true') : s.link.removeAttribute('aria-current');
    if (cur.id === 'ji') ending();
  }

  XI.stepBreath(dt, cur.id === 'breath' || cur.id === 'fang');
  if (wasHeld && !B.hold) S.bell(0, .02); wasHeld = B.hold;

  W.nation.on = cur.id !== 'wanb';
  a.w.step(dt, a.c); if (b !== a) b.w.step(dt, b.c);
  a.w.field(oa); if (b !== a) b.w.field(ob); else { ob.t = oa.t; ob.v.set(oa.v); }
  cur.w.dots(cur.c); put.a = 0; cur.w.you(put, cur.c);

  // 字的位置：人要讓開，墨要墊著；捲過頁首的字，頁首讓它
  P.rects.length = 0; pol.fill(0); let k = 0, hl = false, hr = false;
  for (const [x0, x1] of heads) P.rects.push([XI.toX((x0 + x1) / 2), XI.toY(40), (x1 - x0) / V.S / 2 + .01, 26 / V.S]);
  for (const s of a === b ? [cur] : [a, b]) if (!s.pinned) for (const e of s.el.children) {
    const r = e.getBoundingClientRect();
    if (r.top < 66 && r.bottom > 14) { if (r.left < heads[0][1]) hl = true; if (r.right > heads[1][0]) hr = true; }
  }
  $('where').style.opacity = hl ? 0 : 1; $('snd').style.opacity = $('moon').style.opacity = hr && $('nav').hidden ? 0 : 1;
  for (const s of a === b ? [cur] : [a, b]) for (const e of s.calm) {
    const r = (e.classList.contains('steps') ? e.querySelector('.on') || e : e).getBoundingClientRect(); if (r.bottom < -40 || r.top > H + 40 || !r.width) continue;
    const cx = XI.toX(r.left + r.width / 2), cy = XI.toY(r.top + r.height / 2), hw = r.width / V.S / 2 + .022, hh = r.height / V.S / 2 + .018;
    if (e.dataset.calm === 'k') { if (k < 4) { calm.set([cx, cy, hw + .012, hh + .012], k * 4); pol[k++] = -1; } }
    else P.rects.push([cx, cy, hw, hh]);
  }
  if (cur.w === W.hub || cur.w === W.wave) for (const [x0, x1] of heads) if (k < 4) { calm.set([XI.toX((x0 + x1) / 2), XI.toY(40), (x1 - x0) / V.S / 2 + .02, 30 / V.S], k * 4); pol[k++] = -1; }
  P.step(dt);

  const e = 1 - Math.exp(-put.k * dt);
  if (Y.a < .01) { Y.x = put.x; Y.y = put.y; }
  Y.x += (put.x - Y.x) * e; Y.y += (put.y - Y.y) * e; Y.r = ease(Y.r, put.r, 8, dt); Y.a = ease(Y.a, put.a, 7, dt);
  you[0] = Y.x; you[1] = Y.y; you[2] = Y.r; you[3] = Y.a;

  draw.ta = oa.t; draw.tb = ob.t; draw.m = a === b ? 0 : m * m * (3 - 2 * m); draw.t = T; draw.ss = G.scale === 1 && (oa.t === 8 || ob.t === 8 || oa.t === 3 || ob.t === 3);
  G.draw(draw);

  if (cur.cue) cur.cue.style.setProperty('--k', (cur.w.cue ? cur.w.cue() : B.b).toFixed(3));
  const vel = (B.b - pb) / dt; pb = B.b;
  S.set({ b: B.b, v: vel, key: cur.chN, loud: cur.w === W.hub ? W.hub.z : cur.id === 'mai' ? W.market.F * .6 : cur.w === W.crowd ? W.crowd.r * .4 : 0, quiet: cur.id === 'shei' || cur.id === 'mei' || W.hub.still > .4 });

  const ph = clamp(y / (document.documentElement.scrollHeight - H)), x = 14 * Math.cos(ph * Math.PI);
  $('moonlit').setAttribute('d', `M0-14A14 14 0 0 1 0 14A${Math.abs(x).toFixed(2)} 14 0 0 ${x > 0 ? 0 : 1} 0-14Z`);

  // 跑不動就降解析度，不降內容。連續兩秒都慢才算，偶發的卡頓不算
  if (raw < .1) {
    slow += raw;
    if (++cnt === 60) { lag = slow / cnt > .025 ? lag + 1 : 0; if (lag > 1 && G.scale > .5) { G.scale = Math.max(.5, G.scale - .2); G.resize(); lag = 0; } cnt = slow = 0; }
  } else cnt = slow = 0;
}

/* 游標外的圈：告訴你這裡可以按 */
function ring0(on) { $('cur').style.opacity = !I.touch && (on || now === 0) ? 1 : 0; }
if (!I.touch) {
  const c = $('cur');
  addEventListener('pointermove', e => { c.style.translate = `${e.clientX}px ${e.clientY}px`; ring0(secs[now]?.cue); }, { passive: true });
  addEventListener('pointerdown', () => c.style.scale = '1.9'); addEventListener('pointerup', () => c.style.scale = '1');
}

history.scrollRestoration = 'manual';
XI.layout(); G.init();
if (!G.ok) { W.breath.step = () => {}; XI.say('cue0s', '這個瀏覽器不支援 WebGL2，只看得到文字。'); }
const land = () => { measure(); const s = secs.find(q => '#' + q.id === location.hash); if (s) go(s); };
scrollTo(0, 0); land();
requestAnimationFrame(t => { last = t; frame(t); });
document.fonts.ready.then(land);
})();
