/* =====================================================================
   一閃 衣装屋（2026-11-29）: 持っている衣装を着る・銭か玉鋼で買う
   一覧と持ち物はサーバー（supabase/costume.sql）。公開前は神様だけに見える。
   ===================================================================== */
(function(){
'use strict';
const $ = id => document.getElementById(id);
const N = window.IssenNet, CO = window.IssenCostume;
const TIERC = { '並': '#d9d3c4', '上': '#9cc4ea', '極': '#e8c35a', '幻': '#e9b8ff', '絶': '#ffffff' };
const TABS = [['all', '全部'], ['並', '並'], ['上', '上'], ['極', '極'], ['幻', '幻'], ['ev', '限定'], ['mine', '持っている']];
let S = null, SEL = null, TAB = 'all', sure = '';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const msg = (t, bad) => { const m = $('e_msg'); m.textContent = t || ''; m.classList.toggle('bad', !!bad); clearTimeout(msg.t); if (t) msg.t = setTimeout(() => { m.textContent = ''; }, 4000); };
async function rpc(fn, args){ const { data, error } = await N.sb.rpc(fn, args || {}); if (error) throw error; return data; }
const has = id => (S.owned || []).includes(id);
const item = id => S.list.find(c => c.id === id);

function render(){
  $('c_coins').textContent = S.coins; $('c_steel').textContent = S.steel;
  $('c_god').hidden = !(S.god && !S.open);
  $('c_tabs').innerHTML = TABS.map(([k, n]) => `<button type="button" data-tab="${k}" class="${TAB === k ? 'on' : ''}">${n}</button>`).join('');
  const show = S.list.filter(c => TAB === 'all' ? true : TAB === 'ev' ? !!c.event : TAB === 'mine' ? has(c.id) : c.tier === TAB && !c.event);
  $('c_grid').innerHTML = `<button type="button" data-id="" class="${SEL === '' ? 'sel' : ''} ${!S.wear ? 'wear' : ''}"><canvas class="fig" data-cos="" width="144" height="180"></canvas><b>着ない</b><small>いつもの姿</small></button>` +
    show.map(c => `<button type="button" data-id="${esc(c.id)}" class="${SEL === c.id ? 'sel' : ''} ${S.wear === c.id ? 'wear' : ''} ${has(c.id) ? '' : 'not'}">
      <span class="tg" style="--tc:${TIERC[c.tier]}">${c.event ? '限' : c.tier}</span><canvas class="fig" data-cos="${esc(c.id)}" width="144" height="180"></canvas>
      <b>${esc(c.name)}</b><small>${has(c.id) ? '持っている' : c.event ? 'イベント限定' : `銭 ${c.coin}・玉鋼 ${c.steel}`}</small></button>`).join('');
  const c = SEL ? item(SEL) : null;
  $('c_name').textContent = c ? c.name : 'いつもの姿';
  $('c_note').textContent = c ? (c.event ? c.note : `${c.tier}　${c.note}`) : '鉢巻と帯だけの、いつもの剣士';
  let act = '';
  if (!c) act = S.wear ? `<button type="button" class="pri" data-wear="">これにする</button>` : `<span class="lim">いま着ています</span>`;
  else if (has(c.id)) act = S.wear === c.id ? `<span class="lim">いま着ています</span><button type="button" data-wear="">脱ぐ</button>` : `<button type="button" class="pri" data-wear="${esc(c.id)}">着る</button>`;
  else if (c.event) act = `<span class="lim">イベントのショップで手に入ります</span>`;
  else act = `<button type="button" class="pri" data-buy="coins" ${S.coins < c.coin && !S.god ? 'disabled' : ''}>${sure === 'coins' ? 'もう一度で買う' : `銭 ${c.coin} で買う`}</button>` +
             `<button type="button" data-buy="steel" ${S.steel < c.steel && !S.god ? 'disabled' : ''}>${sure === 'steel' ? 'もう一度で買う' : `玉鋼 ${c.steel} で買う`}</button>`;
  $('c_act').innerHTML = act;
  drawFigs(0);
}
function drawFigs(t){
  document.querySelectorAll('canvas.fig').forEach(cv => { const c = cv.getContext('2d'), w = cv.width, h = cv.height; c.clearRect(0, 0, w, h);
    c.save(); c.shadowColor = 'rgba(255,255,255,.55)'; c.shadowBlur = 5; CO.figure(c, w * 0.42, h * 0.93, h / 150, cv.dataset.cos || null, t / 16, '#0e0d10'); c.restore(); });
}
function drawBig(t){
  const cv = $('c_big'), c = cv.getContext('2d'), w = cv.width, h = cv.height; c.clearRect(0, 0, w, h);
  const g = c.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.6); g.addColorStop(0, 'rgba(239,232,214,.14)'); g.addColorStop(1, 'rgba(239,232,214,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.save(); c.shadowColor = 'rgba(255,255,255,.6)'; c.shadowBlur = 8; CO.figure(c, w * 0.42, h * 0.94, h / 150 * 0.92, SEL || null, t / 16, '#0e0d10'); c.restore();
}
function tick(t){ if (S) drawBig(t); requestAnimationFrame(tick); }

document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !S) return;
  if (b.dataset.tab) { TAB = b.dataset.tab; render(); return; }
  if (b.dataset.id != null) { SEL = b.dataset.id; sure = ''; render(); return; }
  if (b.dataset.wear != null) {
    try { await rpc('set_costume', { p_id: b.dataset.wear || null }); S.wear = b.dataset.wear || null; try { localStorage.setItem('issen-costume', S.wear || ''); } catch (x) {} msg(S.wear ? `${item(S.wear).name} を着ました` : 'いつもの姿にしました'); render(); }
    catch (x) { msg(N.jp(x), true); }
    return;
  }
  if (b.dataset.buy) {
    if (sure !== b.dataset.buy) { sure = b.dataset.buy; render(); setTimeout(() => { if (sure) { sure = ''; render(); } }, 2500); return; }
    sure = ''; b.disabled = true;
    try { const r = await rpc('buy_costume', { p_id: SEL, p_pay: b.dataset.buy }); S = r.state; msg(`${r.name} を買いました`); render(); }
    catch (x) { msg(N.jp(x), true); render(); }
  }
});

async function load(){
  try { S = await rpc('costume_state'); } catch (e) { S = null; show(N.jp(e)); return; }
  if (!S || !S.visible) { S = null; show('衣装屋はまだ開いていません'); return; }
  SEL = S.wear || ''; try { localStorage.setItem('issen-costume', S.wear || ''); } catch (x) {}
  $('loading').hidden = true; $('ev').hidden = false; render();
}
function show(t){ $('loading').hidden = true; $('c_text').textContent = t; $('closed').hidden = false; }
requestAnimationFrame(tick);
if (!N || !N.configured()) show('通信の設定がありません');
else N.init().then(() => { if (!N.user) { if (document.body.classList.contains('embed')) { $('loading').hidden = true; $('c_text').textContent = 'ログインすると衣装を見られます'; $('closed').hidden = false; } else location.replace('index.html'); return; } load(); });
})();
