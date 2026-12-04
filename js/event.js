/* =====================================================================
   一閃 イベント「八咫降臨」（2026-11-29）
   入口・ショップ・ミニゲーム「落羽返し」・ボス戦の一覧。
   羽・品・衣装はサーバー（supabase/event.sql）が数える。公開前は神様アカウントにだけ見える。
   ===================================================================== */
(function(){
'use strict';
const EV = 'yata';
const $ = id => document.getElementById(id);
const N = window.IssenNet, CO = window.IssenCostume;
const DISPLAY = "'Yuji Syuku','Hiragino Mincho ProN','Yu Mincho',serif";
const TIERC = { '並': '#d9d3c4', '上': '#9cc4ea', '極': '#e8c35a', '幻': '#e9b8ff', '絶': '#ffffff' };
let S = null, TAB = 'mini';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const msg = (t, bad) => { const m = $('e_msg'); m.textContent = t || ''; m.classList.toggle('bad', !!bad); if (t) { clearTimeout(msg.t); msg.t = setTimeout(() => { m.textContent = ''; }, 4000); } };
async function rpc(fn, args){ const { data, error } = await N.sb.rpc(fn, args || {}); if (error) throw error; return data; }

/* ---------- 空（日食と舞う羽） ---------- */
const sky = $('sky'), sx = sky.getContext('2d');
let SW = 0, SH = 0, DPR = 1;
const DRIFT = Array.from({ length: 26 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: 8 + Math.random() * 16, r: Math.random() * 6, v: 0.00025 + Math.random() * 0.0005, w: i % 5 === 0 }));
function fitSky(){ DPR = Math.min(2, devicePixelRatio || 1); SW = innerWidth; SH = innerHeight; sky.width = SW * DPR; sky.height = SH * DPR; }
function featherAt(c, x, y, s, rot, white, al){
  c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = al;
  c.fillStyle = white ? '#f4f1ea' : '#0d0c10';
  c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.34, -s * 0.2, 0, s); c.quadraticCurveTo(-s * 0.26, -s * 0.2, 0, -s); c.fill();
  c.strokeStyle = white ? 'rgba(80,76,70,.5)' : 'rgba(200,205,230,.35)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, -s * 0.9); c.lineTo(0, s * 1.15); c.stroke();
  c.restore();
}
function eclipse(c, x, y, r, t){
  const g = c.createRadialGradient(x, y, r * 0.9, x, y, r * 3.2);
  g.addColorStop(0, 'rgba(255,250,236,.85)'); g.addColorStop(0.18, 'rgba(226,222,240,.35)'); g.addColorStop(1, 'rgba(226,222,240,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3.2, 0, Math.PI * 2); c.fill();
  c.save(); c.globalAlpha = 0.5; c.strokeStyle = 'rgba(255,252,240,.6)'; c.lineWidth = 1;
  for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2 + t * 0.00004, L = r * (1.35 + 0.5 * Math.abs(Math.sin(k * 2.3 + t * 0.0005)));
    c.beginPath(); c.moveTo(x + Math.cos(a) * r * 1.02, y + Math.sin(a) * r * 1.02); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke(); }
  c.restore();
  c.fillStyle = '#060508'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,253,245,.95)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r + 0.6, 0, Math.PI * 2); c.stroke();
}
function drawSky(t){
  const c = sx; c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, SH); g.addColorStop(0, '#0c0b0e'); g.addColorStop(0.65, '#1c1a20'); g.addColorStop(1, '#2b2720');
  c.fillStyle = g; c.fillRect(0, 0, SW, SH);
  eclipse(c, SW * 0.78, Math.min(SH * 0.16, 130), Math.min(SW, 700) * 0.075, t);
  for (const f of DRIFT) { f.y += f.v * 16; if (f.y > 1.08) { f.y = -0.08; f.x = Math.random(); }
    featherAt(c, f.x * SW + Math.sin(t * 0.0008 + f.r) * 18, f.y * SH, f.s, Math.sin(t * 0.0006 + f.r) * 0.9, f.w, f.w ? 0.35 : 0.55); }
}

/* ---------- 入口の画面 ---------- */
function fmtTerm(ev){
  const d = s => { const x = new Date(s); return `${x.getMonth() + 1}月${x.getDate()}日 ${x.getHours()}時`; };
  if (!ev.open) return '期間は公開のときに決まります';
  if (ev.starts && ev.ends) return `${d(ev.starts)} 〜 ${d(ev.ends)}`;
  if (ev.ends) return `${d(ev.ends)} まで`;
  return '開催中';
}
function render(){
  if (!S) return;
  $('e_fe').textContent = S.feathers;
  $('e_term').textContent = fmtTerm(S.ev) + `　・終わると残りの羽は1羽${S.ev.feather_coin}銭に`;
  $('e_god').hidden = !(S.god && !S.ev.live); $('e_godp').hidden = !S.god;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === TAB));
  ['shop', 'mini', 'boss'].forEach(k => { $('p_' + k).hidden = k !== TAB; });
  // ショップ
  $('e_items').innerHTML = S.items.map(i => {
    const done = i.lim != null && i.n >= i.lim, short = S.feathers < i.price;
    if (i.lock === 'all') // 限定の一振り: 並〜絶のボスを全部倒すまで、名前も姿も見せない
      return `<div class="item lock"><span class="ico hide">？</span><div class="it"><span class="tg" style="--tc:#8a8578">？</span><b>？？？</b><small>並〜絶のボスを全部倒すと現れる</small></div>
        <button type="button" disabled>未解放</button></div>`;
    const lockB = i.lock ? S.bosses.find(b => b.tier === i.lock) : null; // 衣装: それを着ているボスを倒すと替えられる
    const left = i.lim != null && i.lim > 1 ? `<small>あと${Math.max(0, i.lim - i.n)}回</small>` : '';
    const KIMG = { bokuto: 'assets/katana_bokuto.png' }; // 絵のある刀は絵で見せる（刃が上）
    const art = i.kind === 'costume' ? `<canvas class="fig" data-cos="${esc(i.arg)}" width="120" height="150"></canvas>` : i.kind === 'katana' && KIMG[i.arg] ? `<span class="ico katana img"><img src="${KIMG[i.arg]}" alt=""></span>` : `<span class="ico ${esc(i.kind)}">${{ katana: '刀', title: '名', coins: '銭', steel: '鋼' }[i.kind] || ''}</span>`;
    const tier = i.kind === 'costume' && CO.LIST[i.arg] ? CO.LIST[i.arg].tier : i.kind === 'katana' ? (KIMG[i.arg] ? '絶' : '限') : '';
    return `<div class="item${done ? ' done' : ''}${!i.ready ? ' wait' : ''}${i.lock ? ' lock' : ''}">${art}<div class="it">${tier ? `<span class="tg" style="--tc:${TIERC[tier] || '#c9a54a'}">${tier}</span>` : ''}<b>${esc(i.name)}</b><small>${lockB ? `${esc(lockB.tier)}の${esc(lockB.name)}を倒すと替えられる` : esc(i.note)}</small>${left}</div>
      <button type="button" data-buy="${esc(i.id)}" ${done || !i.ready || short || i.lock ? 'disabled' : ''}>${!i.ready ? '準備中' : done ? '替えた' : i.lock ? '未解放' : `<span class="fe"></span>${i.price}`}</button></div>`;
  }).join('');
  const owned = S.costumes.owned || [], wear = S.costumes.wear;
  $('e_wear').innerHTML = `<button type="button" data-wear="" class="${!wear ? 'on' : ''}"><canvas class="fig" data-cos="" width="90" height="112"></canvas><span>着ない</span></button>` +
    S.costumes.list.filter(c => S.bosses.some(b => b.costume === c.id)).map(c => { const has = owned.includes(c.id);
      return `<button type="button" data-wear="${esc(c.id)}" class="${wear === c.id ? 'on' : ''}" ${has ? '' : 'disabled'}><canvas class="fig" data-cos="${esc(c.id)}" width="90" height="112"></canvas><span>${esc(c.name)}</span>${has ? '' : '<small>まだ</small>'}</button>`; }).join('');
  // ミニゲーム
  $('e_mstat').textContent = (S.mini_left == null ? '何度でも挑めます' : `今日あと ${S.mini_left} 回`) + `　羽は1回 ${S.ev.mini_min}羽〜${S.ev.mini_max > 0 ? S.ev.mini_max + '羽' : '上限なし'}　最高 ${S.mini_best} 点`;
  { const lo = S.ev.mini_min, cap = S.ev.mini_max > 0 ? S.ev.mini_max : 0, rows = []; // 点と羽（サーバーの式: 最低 + 点÷50、mini_max>0 なら上限）
    const top = cap || Math.max(lo + 14, lo + Math.floor(S.mini_best / 50) + 2), row = (a, b, f) => `<tr${S.mini_best >= a && (b == null || S.mini_best <= b) ? ' class="me"' : ''}><td>${a}${b == null ? ' 点〜' : '〜' + b + ' 点'}</td><td><b>${f}</b> 羽</td></tr>`;
    for (let f = lo; f <= top; f++) { const a = (f - lo) * 50, b = f === cap ? null : a + 49; rows.push(row(a, b, f)); }
    if (!cap) rows.push('<tr><td colspan="2">以下 50点ごとに 1羽ずつ増える（上限なし）</td></tr>');
    $('e_mtab').innerHTML = rows.join(''); }
  // ボス
  let open = true;
  $('e_bosses').innerHTML = S.bosses.map(b => {
    const n = (S.boss || {})[b.tier] | 0, can = open || S.god; open = n > 0;
    return `<div class="boss${can ? '' : ' lock'}" style="--tc:${TIERC[b.tier]}"><canvas class="fig" data-cos="${esc(b.costume)}" data-boss="1" width="120" height="150"></canvas>
      <div class="bi"><span class="tg">${b.tier}</span><b>${esc(b.name)}</b><small>${n ? `倒した ${n} 回　次は ${b.again} 羽` : `初めて倒すと ${b.first} 羽`}</small></div>
      <button type="button" data-boss="${esc(b.tier)}" ${can ? '' : 'disabled'}>${can ? '挑む' : '前のボスを倒すと'}</button></div>`;
  }).join('');
  katPick();
  drawFigs();
}
/* 持っていく刀: 新・一閃と同じ記録（issen-action-kit2 の一つ目）に入れる。一覧はタイトルが置いていく持ち物（issen-action-arm-v1） */
function katPick(){
  const el = $('e_kat'); if (!el || el.dataset.done) return; el.dataset.done = '1';
  let snap = null, kits = null;
  try { snap = JSON.parse(localStorage.getItem('issen-action-arm-v1') || 'null'); } catch (e) {}
  try { kits = JSON.parse(localStorage.getItem('issen-action-kit2') || 'null'); } catch (e) {}
  const owned = (snap && Array.isArray(snap.owned) ? snap.owned : []).slice();
  if (!owned.some(k => k.id === 'mumei')) owned.unshift({ id: 'mumei', mei: '無銘', tier: '並' });
  const has = id => owned.some(k => k.id === id);
  if (!Array.isArray(kits)) kits = [snap && snap.equip && has(snap.equip[0]) ? snap.equip[0] : 'mumei', snap && snap.equip && has(snap.equip[1]) ? snap.equip[1] : 'mumei'];
  const ORD = { '絶': 0, '幻': 1, '極': 2, '上': 3, '並': 4 };
  owned.sort((a, b) => (ORD[a.tier] ?? 5) - (ORD[b.tier] ?? 5));
  const SKILL = { ouka: '花嵐・天桜・植樹', yata: '羽跳・初虧/食甚/復円・八咫烏' };
  el.innerHTML = owned.map(k => `<option value="${esc(k.id)}">${esc(k.mei)}〔${esc(k.tier)}〕${SKILL[k.id] ? '　' + SKILL[k.id] : ''}</option>`).join('');
  el.value = has(kits[0]) ? kits[0] : 'mumei';
  const note = () => { $('e_katw').textContent = SKILL[el.value] ? 'この刀だけの技で戦えます。' : '技は共通（飛ぶ斬撃・昇り斬り・カウンター）です。'; };
  note();
  el.onchange = () => { kits[0] = el.value; try { localStorage.setItem('issen-action-kit2', JSON.stringify(kits)); } catch (e) {} note(); };
}
function drawFigs(){
  document.querySelectorAll('canvas.fig').forEach(cv => {
    const c = cv.getContext('2d'), w = cv.width, h = cv.height, boss = cv.dataset.boss;
    c.clearRect(0, 0, w, h);
    const g = c.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, w * 0.7); g.addColorStop(0, boss ? 'rgba(239,232,214,.22)' : 'rgba(239,232,214,.16)'); g.addColorStop(1, 'rgba(239,232,214,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    CO.figureGlow(c, w * 0.42, h * 0.92, h / 150 * 1.05, cv.dataset.cos || null, 0, '#0e0d10', null, 'rgba(255,255,255,.55)', 5);
  });
}

async function load(){
  try { S = await rpc('event_state', { p_ev: EV }); } catch (e) { S = null; showClosed(N.jp(e)); return; }
  if (S && S.prep) { showClosed(`八咫降臨は開幕の準備中です。開幕まで、勝つたびに羽がたまります（いまの羽 ${S.feathers}）`); return; }
  if (!S || !S.visible) { showClosed(S && S.ended ? 'イベントは終わりました' + (S.paid ? `。残りの羽を ${S.paid} 銭に替えました` : '') : 'イベントはまだ開かれていません'); return; }
  $('loading').hidden = true; $('ev').hidden = false;
  if (S.paid) msg(`残りの羽を ${S.paid} 銭に替えました`);
  render();
}
function showClosed(t){ $('loading').hidden = true; $('ev').hidden = true; $('c_text').textContent = t; $('closed').hidden = false; }

document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.tab) { TAB = b.dataset.tab; try { localStorage.setItem('issen-ev-tab', TAB); } catch (x) {} render(); return; }
  if (b.dataset.buy) {
    const it = S.items.find(i => i.id === b.dataset.buy); if (!it) return;
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.innerHTML = 'もう一度で替える'; setTimeout(() => { delete b.dataset.sure; render(); }, 2500); return; }
    b.disabled = true;
    try { const r = await rpc('event_buy', { p_ev: EV, p_item: it.id }); S = r.state; msg(`${r.name} を替えました`); render(); }
    catch (x) { msg(N.jp(x), true); render(); }
    return;
  }
  if (b.dataset.wear != null) {
    try { await rpc('set_costume', { p_id: b.dataset.wear || null }); S.costumes.wear = b.dataset.wear || null; render(); try { localStorage.setItem('issen-costume', S.costumes.wear || ''); } catch (x) {} }
    catch (x) { msg(N.jp(x), true); }
    return;
  }
  if (b.dataset.boss && b.tagName === 'BUTTON' && !b.classList.contains('fig')) { location.href = 'action.html?m=boss&t=' + encodeURIComponent(b.dataset.boss) + '&r=' + Date.now().toString(36); return; }
  if (b.dataset.god) {
    try { S = await rpc('god_event_feathers', { p_ev: EV, p_n: b.dataset.god === 'add' ? 500 : 0, p_reset: b.dataset.god === 'reset' }); render(); msg(b.dataset.god === 'add' ? '羽を500足しました' : '進みを消しました'); }
    catch (x) { msg(N.jp(x), true); }
    return;
  }
  if (b.id === 'e_mgo') { MG.open(); return; }
});

/* =====================================================================
   ミニゲーム「落羽返し」
   黒い羽は輪に入ったら「斬」、白い羽は斬らない。左右から迫る烏は輪に届く瞬間に「返」。
   ===================================================================== */
const MG = (function(){
  const box = $('mg'), cv = $('mgc'), c = cv.getContext('2d');
  const RAMP = 90000, LIVES = 3; // 時間制限なし（命が尽きるか「終える」まで）。RAMP かけて最も速くなる
  let W = 0, H = 0, D = 1, G = null, raf = 0;
  const WIN = { ret: 90, just: 25 }; // 見切りの幅（ミリ秒）: 烏が輪に届く時から±ret で返す、±just で明鏡止水
  function fit(){ D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
  const geo = () => { const s = Math.max(0.6, Math.min(1.05, H / 760)), R = Math.max(30, Math.min(W, H) * 0.075), gy = H * 0.76, cy = gy - 128 * s - R * 0.75; return { cx: W / 2, cy, R, gy, s }; };
  function start(){
    G = { t: 0, last: performance.now(), lives: LIVES, score: 0, combo: 0, best: 0, objs: [], fx: [], cool: 0, stiff: 0, nextF: 600, nextC: 4500, pose: 0, poseK: '', over: false, just: 0, hurt: 0 };
    $('mg_end').hidden = true; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function open(){ box.hidden = false; fit(); start(); }
  $('mg_stop').onclick = () => { if (G && !G.over) end(); };
  function close(){ cancelAnimationFrame(raf); box.hidden = true; G = null; load(); }
  const lvl = () => Math.min(1, G.t / RAMP);
  function spawnFeather(){
    const g = geo(), white = Math.random() < 0.22 + lvl() * 0.12;
    const x0 = g.cx + (Math.random() * 2 - 1) * Math.min(W * 0.4, 320);
    const dur = 2600 - lvl() * 1100; // 輪まで落ちる時間
    G.objs.push({ k: 'f', white, x0, t0: G.t, dur, ph: Math.random() * 6, rot: Math.random() * 6 });
  }
  function spawnCrow(){
    const side = Math.random() < 0.5 ? -1 : 1, dur = 1700 - lvl() * 700;
    G.objs.push({ k: 'c', side, t0: G.t + 600, dur, warn: G.t, done: false }); // 0.6秒前に「！」
  }
  function fpos(o){ const g = geo(), p = (G.t - o.t0) / o.dur; const y = -30 + (g.cy + 30) * p; const x = o.x0 + (g.cx - o.x0) * Math.min(1, p) + Math.sin(G.t * 0.003 + o.ph) * 22 * (1 - Math.min(1, p) * 0.6); return [x, y, p]; }
  function cpos(o){ const g = geo(), p = (G.t - o.t0) / o.dur, from = o.side * (W / 2 + 60); let x;
    if (o.back) { const q = (G.t - o.back) / 500; x = g.cx + o.side * g.R * 0.7 + o.side * q * W * 0.7; return [x, g.cy - q * 140, p]; }
    x = g.cx + from + (o.side * g.R * 0.7 - from) * p; return [x, g.cy + Math.sin(G.t * 0.02) * 4, p]; }
  function cut(){
    if (!G || G.over || G.cool > 0 || G.stiff > 0) return;
    const g = geo(); let blk = 0, wht = 0;
    for (const o of G.objs) { if (o.k !== 'f' || o.gone) continue; const [x, y] = fpos(o); if (Math.hypot(x - g.cx, y - g.cy) < g.R) { o.gone = G.t; o.cutAt = [x, y]; if (o.white) wht++; else blk++; } }
    G.pose = G.t; G.poseK = 'cut'; G.poseSide = 1;
    G.fx.push({ k: 'slash', t: G.t, a: -0.12 + Math.random() * 0.06 });
    if (wht) { hurt('白い羽を斬った'); }
    if (blk) { for (let i = 0; i < blk; i++) { G.score += 10 + Math.min(G.combo, 10); G.combo++; } G.best = Math.max(G.best, G.combo); G.cool = 220; }
    if (!blk && !wht) { G.stiff = 450; G.combo = 0; }
  }
  function ret(){
    if (!G || G.over || G.stiff > 0) return;
    let hit = null, dt = 1e9;
    for (const o of G.objs) { if (o.k !== 'c' || o.done) continue; const ta = o.t0 + o.dur, d = Math.abs(G.t - ta); if (d < dt) { dt = d; hit = o; } }
    G.pose = G.t; G.poseK = 'ret'; if (hit) G.poseSide = hit.side;
    if (hit && dt <= WIN.ret) {
      hit.done = true; hit.back = G.t; const just = dt <= WIN.just;
      G.score += just ? 60 : 30; G.combo++; G.best = Math.max(G.best, G.combo);
      G.fx.push({ k: 'diag', t: G.t, side: hit.side, just });
      if (just) { G.just = G.t; G.fx.push({ k: 'word', t: G.t, s: '明鏡止水' }); }
      G.cool = 120;
    } else { G.stiff = 650; G.combo = 0; G.fx.push({ k: 'word', t: G.t, s: '空振り', small: true }); }
  }
  function hurt(why){ G.lives--; G.combo = 0; G.hurt = G.t; G.fx.push({ k: 'word', t: G.t, s: why, small: true, red: true }); if (G.lives <= 0) end(); }
  function step(dt){
    G.t += dt; G.cool = Math.max(0, G.cool - dt); G.stiff = Math.max(0, G.stiff - dt);
    if (G.t >= G.nextF) { spawnFeather(); if (Math.random() < lvl() * 0.5) spawnFeather(); G.nextF = G.t + 1050 - lvl() * 500 + Math.random() * 300; }
    if (G.t >= G.nextC) { spawnCrow(); G.nextC = G.t + 3600 - lvl() * 2000 + Math.random() * 1200; }
    const g = geo();
    for (const o of G.objs) {
      if (o.k === 'f' && !o.gone) { const [, y] = fpos(o); if (y > g.cy + g.R * 1.1 && !o.passed) { o.passed = true; if (!o.white) G.combo = 0; } if (y > g.gy + 40) o.gone = G.t; }
      if (o.k === 'c' && !o.done && G.t > o.t0 + o.dur + WIN.ret) { o.done = true; o.through = G.t; hurt('烏に討たれた'); }
    }
    G.objs = G.objs.filter(o => !(o.gone && G.t - o.gone > 600) && !(o.back && G.t - o.back > 700) && !(o.through && G.t - o.through > 900));
    G.fx = G.fx.filter(f => G.t - f.t < 900);
  }
  async function end(){
    if (G.over) return; G.over = true;
    $('mg_h').textContent = G.lives <= 0 ? '討たれた' : '刀を納めた';
    $('mg_sc').textContent = `${G.score} 点　最大 ${G.best} 連`;
    $('mg_got').textContent = '羽を数えています…'; $('mg_end').hidden = false;
    try { const r = await rpc('event_mini', { p_ev: EV, p_score: G.score });
      $('mg_got').innerHTML = r.got ? `羽 <b>+${r.got}</b>` + (r.mini_left == null ? '' : `　（今日あと ${r.mini_left} 回）`) : '今日はもう羽がもらえません（明日また）';
      if (S) { S.feathers = r.feathers; S.mini_left = r.mini_left; S.mini_best = Math.max(S.mini_best, G.score); }
    } catch (e) { $('mg_got').textContent = N.jp(e); }
  }
  /* 剣士の構え: 斬＝上から横へ振り抜く、返＝烏の側へ斜めに払う。腕と刀の角度（度）を時間で動かす */
  function pose(t){
    const q = G.pose ? t - G.pose : 1e9, side = G.poseSide || 1;
    const ease = (a, b, u) => a + (b - a) * (1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3));
    if (G.poseK === 'cut' && q < 420) { // 振りかぶる（60ms）→ 振り抜く（70ms）→ 残心 → 戻る
      if (q < 60) return { am: ease(-30, 70, q / 60), sa: ease(25, 120, q / 60), flip: 1 };
      if (q < 130) return { am: ease(70, -5, (q - 60) / 70), sa: ease(120, -20, (q - 60) / 70), flip: 1, lunge: 10 };
      if (q < 300) return { am: -5, sa: -20, flip: 1, lunge: 10 };
      return { am: ease(-5, -30, (q - 300) / 120), sa: ease(-20, 25, (q - 300) / 120), flip: 1, lunge: ease(10, 0, (q - 300) / 120) };
    }
    if (G.poseK === 'ret' && q < 420) {
      if (q < 50) return { am: ease(-30, 55, q / 50), sa: ease(25, 80, q / 50), flip: side };
      if (q < 120) return { am: ease(55, -40, (q - 50) / 70), sa: ease(80, -60, (q - 50) / 70), flip: side, lunge: 8 };
      if (q < 300) return { am: -40, sa: -60, flip: side, lunge: 8 };
      return { am: ease(-40, -30, (q - 300) / 120), sa: ease(-60, 25, (q - 300) / 120), flip: side, lunge: ease(8, 0, (q - 300) / 120) };
    }
    return { am: -30, sa: 25, flip: side };
  }
  function crow(x, y, d, fr, al){
    c.save(); c.translate(x, y); c.scale(d, 1); c.globalAlpha = al;
    c.fillStyle = '#0b0a0d'; c.shadowColor = 'rgba(255,255,255,.6)'; c.shadowBlur = 6;
    const fl = Math.sin(fr * 0.5) * 16;
    c.beginPath(); c.ellipse(0, 0, 20, 9, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(16, -5, 7, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(21, -6); c.lineTo(33, -3); c.lineTo(21, -1); c.fill();
    c.beginPath(); c.moveTo(-4, -2); c.quadraticCurveTo(-14, -26 - fl, -34, -18 - fl * 1.4); c.quadraticCurveTo(-20, -8, -10, 2); c.fill();
    c.beginPath(); c.moveTo(-18, 0); c.lineTo(-34, 6); c.lineTo(-30, -4); c.fill();
    c.fillStyle = '#c8372d'; c.shadowBlur = 0; c.beginPath(); c.arc(18, -6, 1.6, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  function draw(){
    const g = geo(), t = G.t; c.setTransform(D, 0, 0, D, 0, 0);
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0d0c10'); bg.addColorStop(0.7, '#23202a'); bg.addColorStop(1, '#3a3428');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    eclipse(c, W * 0.82, Math.min(H * 0.17, 110), Math.min(W, H) * 0.07, performance.now());
    if (G.just && t - G.just < 500) { c.fillStyle = `rgba(255,255,255,${0.35 * (1 - (t - G.just) / 500)})`; c.fillRect(0, 0, W, H); }
    if (G.hurt && t - G.hurt < 400) { c.fillStyle = `rgba(200,55,45,${0.3 * (1 - (t - G.hurt) / 400)})`; c.fillRect(0, 0, W, H); }
    // 地面
    c.fillStyle = '#0c0b0d'; c.fillRect(0, g.gy, W, H - g.gy);
    c.strokeStyle = 'rgba(239,232,214,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, g.gy + 0.5); c.lineTo(W, g.gy + 0.5); c.stroke();
    // 斬る輪
    const busy = G.stiff > 0;
    c.save(); c.setLineDash([3, 7]); c.strokeStyle = busy ? 'rgba(200,55,45,.5)' : 'rgba(239,232,214,.45)'; c.lineWidth = 1.4;
    c.beginPath(); c.arc(g.cx, g.cy, g.R, 0, Math.PI * 2); c.stroke(); c.restore();
    // 剣士
    const wear = S && S.costumes ? S.costumes.wear : null;
    const ps = pose(t); CO.figureGlow(c, g.cx - 12 * g.s * (ps.flip || 1), g.gy, g.s, wear, t / 16, '#0e0d10', ps, 'rgba(255,255,255,.7)', 8);
    // 羽と烏
    for (const o of G.objs) {
      if (o.k === 'f') { let [x, y] = fpos(o); let al = 1;
        if (o.gone && o.cutAt) { const q = (t - o.gone) / 600; [x, y] = o.cutAt; al = 1 - q;
          featherAt(c, x - q * 26, y + q * 30, 12, o.rot + q * 3, o.white, al); featherAt(c, x + q * 26, y + q * 40, 12, o.rot - q * 3, o.white, al); continue; }
        if (o.gone) al = Math.max(0, 1 - (t - o.gone) / 600);
        c.save(); if (!o.white) { c.shadowColor = 'rgba(255,255,255,.55)'; c.shadowBlur = 5; }
        featherAt(c, x, y, 13, o.rot + Math.sin(t * 0.004 + o.ph) * 0.7, o.white, al); c.restore(); }
      if (o.k === 'c') {
        if (t < o.t0) { const q = (o.t0 - t) / 600; c.fillStyle = `rgba(200,55,45,${0.9 - q * 0.5})`; c.font = `700 ${28 + (1 - q) * 10}px ${DISPLAY}`; c.textAlign = 'center';
          c.fillText('！', o.side < 0 ? 26 : W - 26, g.cy + 10); continue; }
        const [x, y] = cpos(o); crow(x, y, -o.side * (o.back ? -1 : 1), t / 16, o.through ? Math.max(0, 1 - (t - o.through) / 900) : 1);
      }
    }
    // 斬撃
    for (const f of G.fx) { const q = (t - f.t) / (f.k === 'word' ? 900 : 260); if (q > 1) continue;
      if (f.k === 'slash') { c.save(); c.translate(g.cx, g.cy); c.rotate(f.a); c.globalCompositeOperation = 'lighter';
        const L = g.R * 2.6, w = 7 * (1 - q); c.fillStyle = `rgba(255,253,245,${1 - q})`;
        c.beginPath(); c.moveTo(-L / 2, 0); c.quadraticCurveTo(0, -w, L / 2, 0); c.quadraticCurveTo(0, w * 0.4, -L / 2, 0); c.fill(); c.restore(); }
      if (f.k === 'diag') { c.save(); c.translate(g.cx + f.side * g.R * 0.6, g.cy); c.rotate(f.side * -0.75); c.globalCompositeOperation = 'lighter';
        const L = g.R * 2.4, w = (f.just ? 10 : 6) * (1 - q); c.fillStyle = f.just ? `rgba(255,255,255,${1 - q})` : `rgba(240,236,255,${1 - q})`;
        c.beginPath(); c.moveTo(-L / 2, 0); c.quadraticCurveTo(0, -w, L / 2, 0); c.quadraticCurveTo(0, w * 0.4, -L / 2, 0); c.fill(); c.restore(); }
      if (f.k === 'word') { c.save(); c.globalAlpha = 1 - q * q; c.textAlign = 'center';
        c.font = f.small ? `500 15px 'Zen Kaku Gothic New',sans-serif` : `400 ${Math.min(64, W * 0.09)}px ${DISPLAY}`;
        c.fillStyle = f.red ? '#f3a294' : '#f4f1ea'; c.fillText(f.s, g.cx, (f.small ? g.cy - g.R - 18 : H * 0.36) - q * 18); c.restore(); }
    }
    if (G.combo >= 3) { c.fillStyle = 'rgba(239,232,214,.8)'; c.font = `400 22px ${DISPLAY}`; c.textAlign = 'center'; c.fillText(`${G.combo} 連`, g.cx, g.cy + g.R + 30); }
    $('mg_t').textContent = Math.floor(t / 1000) + '秒';
    $('mg_s').textContent = G.score + ' 点';
    $('mg_l').textContent = '●'.repeat(Math.max(0, G.lives)) + '○'.repeat(LIVES - Math.max(0, G.lives));
    $('mg_cut').classList.toggle('busy', G.stiff > 0 || G.cool > 0); $('mg_ret').classList.toggle('busy', G.stiff > 0);
  }
  function loop(now){
    if (!G) return;
    const dt = Math.min(50, now - G.last); G.last = now;
    if (!G.over) step(dt);
    draw(); raf = requestAnimationFrame(loop);
  }
  const press = (el, f) => el.addEventListener('pointerdown', e => { e.preventDefault(); f(); });
  press($('mg_cut'), cut); press($('mg_ret'), ret);
  addEventListener('keydown', e => { if (box.hidden || e.repeat) return;
    if (['f', 'F', 'ArrowLeft', 'z', 'Z'].includes(e.key)) { e.preventDefault(); cut(); }
    if (['j', 'J', 'ArrowRight', 'x', 'X', ' '].includes(e.key)) { e.preventDefault(); ret(); } });
  $('mg_again').onclick = () => start();
  $('mg_close').onclick = () => close();
  addEventListener('resize', () => { if (!box.hidden) fit(); });
  return { open, close, get G(){ return G; }, cut, ret };
})();

/* ---------- 始める ---------- */
function tick(t){ if ($('mg').hidden) drawSky(t); requestAnimationFrame(tick); } // 衣装の絵は render の時に一度だけ描く（毎コマ描くと重い）。ミニゲーム中は空を止める
fitSky(); addEventListener('resize', fitSky); requestAnimationFrame(tick);
try { TAB = localStorage.getItem('issen-ev-tab') || 'mini'; } catch (e) {}
if (!N || !N.configured()) { showClosed('通信の設定がありません'); }
else N.init().then(() => { if (!N.user) { location.replace('index.html'); return; } load(); });
window.__ev = { MG, get S(){ return S; }, load };
})();
