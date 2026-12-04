/* =====================================================================
   一閃 衣装（イベント「八咫降臨」のボスの装束。2026-11-29）
   棒人間の上に重ねて描く。座標は剣士の足元が原点、+x が前、+y が上（新・一閃の drawFighter と同じ）。
   layer: 'back'（体の後ろ: 羽・日輪）/ 'body'（胴の上: 羽織・袈裟）/ 'head'（頭の上: 笠・面）/ 'arm'（前の腕の上: 袖。g.ex,ey=肘 g.wx,wy=手）
   g: { hx, hy 腰, shx, shy 肩, hcx, hcy 頭, lean 体の傾き(ラジアン), fr フレーム, ink 墨の色 }
   ===================================================================== */
(function(root){
'use strict';
const LIST = {
  // 恒常の衣装（衣装屋で銭か玉鋼で買う）
  hachi_ai:   { name: '藍の鉢巻',   tier: '並', band: true }, // band: いつもの鉢巻（朱/藍）の代わりに巻く
  hachi_shiro:{ name: '白の鉢巻',   tier: '並', band: true },
  hachi_kin:  { name: '金の鉢巻',   tier: '並', band: true },
  hokkamuri:  { name: '頬かむり',   tier: '並' },
  sugegasa:   { name: '菅笠',       tier: '並' },
  ajirogasa:  { name: '網代笠',     tier: '上' },
  amigasa:    { name: '深編笠',     tier: '上' },
  tasuki:     { name: '白の襷',     tier: '上' },
  ai_haori:   { name: '藍の羽織',   tier: '上' },
  hachigane:  { name: '鉢金',       tier: '上', band: true },
  jinbaori:   { name: '陣羽織',     tier: '極' },
  kitsune:    { name: '狐の面',     tier: '極' },
  kabuto:     { name: '兜',         tier: '極' },
  tengu_aka:  { name: '天狗の面',   tier: '極' },
  oni:        { name: '鬼の面',     tier: '幻' },
  hagoromo:   { name: '月の羽衣',   tier: '幻' },
  raijin:     { name: '雷神',       tier: '幻' },
  ryu_haori:  { name: '龍の羽織',   tier: '幻' },
  // イベント「八咫降臨」の限定（ボスの装束）
  jingasa:   { name: '藍の野良着', tier: '並', dress: true },
  k_tengu:   { name: '鈍色の袴',   tier: '上', dress: true },
  yamabushi: { name: '柿渋の裁着袴', tier: '極', dress: true },
  yogarasu:  { name: '深緑の十徳', tier: '幻', dress: true },
  yata_kan:  { name: '鉄紺の着流し', tier: '絶', dress: true } // dress: いつもの鉢巻と帯を巻かず、衣装が帯まで自分で描く
};
const BLACK = '#17161a', CROW = '#232129', SHEEN = 'rgba(120,130,170,.55)', GOLD = '#c9a54a', SHU = '#c8372d', WHITE = '#f4f1ea';

/* 2026-12 見直しの共通: 胴に沿った座標（t=腰0→肩1、w=前+/後ろ-）と、抑えた色 */
const SUMI = '#141316', NIBI = '#46434a', KINARI = '#e4dccb', KINARI_D = '#b9b09c', GOFUN = 'rgba(238,233,222,.92)';
function torso(g){ const ux = g.shx - g.hx, uy = g.shy - g.hy, L = Math.hypot(ux, uy) || 1, fx = uy / L, fy = -ux / L; return (t, w) => [g.hx + ux * t + fx * w, g.hy + uy * t + fy * w]; }
function poly(c, pts, col){ c.fillStyle = col; c.beginPath(); c.moveTo(...pts[0]); for (let k = 1; k < pts.length; k++) c.lineTo(...pts[k]); c.closePath(); c.fill(); }

/* 和服の袖: 肩から腕に沿って袖口まで、下へ袂が垂れる。frac=腕のどこまで覆うか、drop=袂の深さ（px） */
function sleeve(c, g, col, frac, drop, edge){
  const ex = g.ex == null ? g.shx + 14 : g.ex, ey = g.ey == null ? g.shy - 10 : g.ey, wx = g.wx == null ? ex + 14 : g.wx, wy = g.wy == null ? ey - 10 : g.wy;
  const ux = (frac <= 0.5 ? ex : wx), uy = (frac <= 0.5 ? ey : wy), f = frac <= 0.5 ? frac * 2 : (frac - 0.5) * 2;
  const ax = frac <= 0.5 ? g.shx + (ex - g.shx) * f : ex + (wx - ex) * f, ay = frac <= 0.5 ? g.shy + (ey - g.shy) * f : ey + (wy - ey) * f;
  const sw = Math.sin(g.fr * 0.06) * 1.5, lowA = Math.min(ay, g.shy) - drop, bx = (g.shx + ax) / 2;
  c.fillStyle = col; c.beginPath(); c.moveTo(g.shx - 3, g.shy + 3); c.lineTo(ax, ay + 4); c.lineTo(ax + 1, ay - 4);
  c.quadraticCurveTo(ax - 2, lowA + 2, bx + sw, lowA + sw); c.quadraticCurveTo(g.shx - 7, lowA + 4, g.shx - 5, g.shy - 4); c.closePath(); c.fill();
  if (edge) { c.strokeStyle = edge; c.lineWidth = 0.8; c.beginPath(); c.moveTo(ax, ay + 4); c.lineTo(ax + 1, ay - 4); c.stroke(); }
}
function feather(c, x, y, len, ang, col, edge){ // 一枚の羽（根元 x,y から ang の向きへ）
  c.save(); c.translate(x, y); c.rotate(ang);
  c.fillStyle = col; c.beginPath(); c.moveTo(0, 0);
  c.quadraticCurveTo(len * 0.45, len * 0.16, len, 0); c.quadraticCurveTo(len * 0.45, -len * 0.12, 0, 0); c.fill();
  if (edge) { c.strokeStyle = edge; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, 0); c.lineTo(len * 0.95, 0); c.stroke(); }
  c.restore();
}
function wing(c, x, y, s, fr, col, sheen, n){ // 背の羽（後ろ上へ広がる）
  const flap = Math.sin(fr * 0.12) * 0.08;
  for (let k = 0; k < n; k++) {
    const a = Math.PI * (0.62 + k * 0.075) + flap * (1 + k * 0.2), L = s * (0.75 + 0.35 * Math.sin((k + 1) / (n + 1) * Math.PI));
    feather(c, x, y, L, a, col, sheen);
  }
}
function beak(c, g, len, col, tip){ // 烏の嘴（頭の前へ）
  const a = g.lean * 0.6;
  c.save(); c.translate(g.hcx, g.hcy); c.rotate(-a);
  c.fillStyle = col; c.beginPath(); c.moveTo(4, 4); c.quadraticCurveTo(len * 0.6, 2, len, -3); c.quadraticCurveTo(len * 0.5, -6, 5, -4); c.closePath(); c.fill();
  if (tip) { c.fillStyle = tip; c.beginPath(); c.moveTo(len * 0.7, -1.5); c.lineTo(len, -3); c.lineTo(len * 0.72, -4.6); c.fill(); }
  c.fillStyle = SHU; c.beginPath(); c.arc(4, 3, 1.6, 0, Math.PI * 2); c.fill(); // 目の朱
  c.restore();
}
function robe(c, g, top, bot, w0, w1, col, trim){ // 胴に沿う羽織（肩から腰の下まで）
  const ux = g.shx - g.hx, uy = g.shy - g.hy, L = Math.hypot(ux, uy) || 1, nx = -uy / L, ny = ux / L;
  const P = (t, w) => [g.hx + ux * t + nx * w, g.hy + uy * t + ny * w];
  const a = P(top, -w0), b = P(top, w0), cc = P(bot, w1), d = P(bot, -w1 * 1.15);
  c.fillStyle = col; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(cc[0], cc[1]); c.lineTo(d[0], d[1]); c.closePath(); c.fill();
  if (trim) { c.strokeStyle = trim; c.lineWidth = 1.6; c.beginPath(); c.moveTo(cc[0], cc[1]); c.lineTo(d[0], d[1]); c.stroke(); }
}
function pompom(c, x, y, r, col){ c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
function along(g, t){ return [g.hx + (g.shx - g.hx) * t, g.hy + (g.shy - g.hy) * t]; }

function headFrame(c, g){ c.save(); c.translate(g.hcx, g.hcy); c.rotate(-g.lean * 0.6); }
function band(c, g, col, tail){ // 額に巻く帯と、後ろへなびく端
  headFrame(c, g); c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(-10, 3); c.lineTo(10.5, 5); c.stroke();
  if (tail) { const fl = Math.sin(g.fr * 0.3) * 4; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-9, 3); c.quadraticCurveTo(-21, 6 + fl, -32, fl * 1.3); c.moveTo(-9, 3); c.quadraticCurveTo(-19, -1 - fl, -27, -6 - fl); c.stroke(); }
  c.restore();
}
function mask(c, g, col, rim){ headFrame(c, g); c.fillStyle = col; c.beginPath(); c.ellipse(3.5, 0, 8.5, 10.5, 0, 0, Math.PI * 2); c.fill(); if (rim) { c.strokeStyle = rim; c.lineWidth = 0.8; c.stroke(); } return c; } // 呼んだ側で restore
const DRAW = {
  hachi_ai(c, L, g){ if (L === 'head') band(c, g, '#2c4f96', true); },
  hachi_shiro(c, L, g){ if (L === 'head') band(c, g, '#f4f1ea', true); },
  hachi_kin(c, L, g){ if (L === 'head') { band(c, g, GOLD, true); headFrame(c, g); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(9, 4.6, 1.4, 0, Math.PI * 2); c.fill(); c.restore(); } },
  hokkamuri(c, L, g){ // 豆絞りの手ぬぐいを頭にかぶり、鼻の下で結ぶ
    if (L !== 'head') return; headFrame(c, g);
    c.fillStyle = '#e9e4d8'; c.beginPath(); c.arc(0, 0, 12, -0.35, Math.PI + 0.5); c.lineTo(-6, -10); c.quadraticCurveTo(2, -4, 9, -5); c.closePath(); c.fill();
    c.fillStyle = '#2c4f96'; for (const [x, y] of [[-6, 6], [0, 9], [6, 6], [-9, 0], [-3, 3], [3, 3]]) { c.beginPath(); c.arc(x, y, 1.1, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#e9e4d8'; c.beginPath(); c.ellipse(11, -5, 3, 1.8, 0.5, 0, Math.PI * 2); c.ellipse(11, -5, 3, 1.8, -0.6, 0, Math.PI * 2); c.fill();
    c.restore();
  },
  sugegasa(c, L, g){ // 菅笠: 浅く広い円錐
    if (L !== 'head') return; headFrame(c, g);
    c.fillStyle = '#c8a96a'; c.beginPath(); c.moveTo(-25, 6); c.lineTo(0, 17); c.lineTo(25, 6); c.quadraticCurveTo(0, 9, -25, 6); c.fill();
    c.strokeStyle = 'rgba(80,60,30,.55)'; c.lineWidth = 0.7; c.beginPath(); for (let k = -3; k <= 3; k++) { c.moveTo(0, 17); c.lineTo(k * 7.5, 7.2); } c.stroke();
    c.strokeStyle = '#7a5a2e'; c.lineWidth = 1; c.beginPath(); c.moveTo(-4, 7); c.lineTo(-2, -9); c.moveTo(4, 7); c.lineTo(2, -9); c.stroke();
    c.restore();
  },
  ajirogasa(c, L, g){ // 網代笠: 丸い頂の大きな笠
    if (L !== 'head') return; headFrame(c, g);
    c.fillStyle = '#a9824d'; c.beginPath(); c.moveTo(-23, 5); c.bezierCurveTo(-20, 22, 20, 22, 23, 5); c.quadraticCurveTo(0, 9, -23, 5); c.fill();
    c.save(); c.clip(); c.strokeStyle = 'rgba(60,40,18,.45)'; c.lineWidth = 0.8; c.beginPath();
    for (let k = -30; k < 30; k += 4) { c.moveTo(k, 4); c.lineTo(k + 16, 22); c.moveTo(k + 16, 4); c.lineTo(k, 22); } c.stroke(); c.restore();
    c.restore();
  },
  amigasa(c, L, g){ // 深編笠: 顔まで覆う籠
    if (L !== 'head') return; headFrame(c, g);
    c.fillStyle = '#9c7c48'; c.beginPath(); c.ellipse(0.5, 2, 13.5, 16, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(50,34,14,.55)'; c.lineWidth = 0.8; c.beginPath(); for (let y = -12; y <= 16; y += 3.2) { const w = Math.sqrt(Math.max(0, 1 - ((y - 2) / 16) ** 2)) * 13.5; c.moveTo(0.5 - w, y); c.lineTo(0.5 + w, y); } c.stroke();
    c.fillStyle = 'rgba(20,16,10,.55)'; c.fillRect(4, -3, 8, 2.4);
    c.restore();
  },
  tasuki(c, L, g){ // 白の襷: 胴に十字
    if (L !== 'body') return; const [x1, y1] = along(g, 0.95), [x0, y0] = along(g, 0.12);
    c.strokeStyle = WHITE; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x1 - 7, y1); c.lineTo(x0 + 7, y0); c.moveTo(x1 + 7, y1); c.lineTo(x0 - 7, y0); c.stroke();
    c.fillStyle = WHITE; c.beginPath(); c.moveTo(x1 - 7, y1); c.quadraticCurveTo(x1 - 22, y1 + 4 + Math.sin(g.fr * 0.25) * 3, x1 - 26, y1 - 6); c.lineTo(x1 - 6, y1 - 3); c.fill();
  },
  ai_haori(c, L, g){ if (L === 'body') robe(c, g, 1.04, -0.35, 10, 15, '#24365e', 'rgba(239,232,214,.8)'); },
  hachigane(c, L, g){ // 鉢金: 鉄の板のついた鉢巻
    if (L !== 'head') return; band(c, g, '#3a3530', true); headFrame(c, g);
    c.fillStyle = '#b9bec7'; c.strokeStyle = '#59606b'; c.lineWidth = 0.7; c.beginPath(); c.rect(2, 1.5, 8.5, 6); c.fill(); c.stroke();
    c.fillStyle = '#59606b'; c.beginPath(); c.arc(4, 4.5, 0.8, 0, 7); c.arc(8.5, 4.5, 0.8, 0, 7); c.fill(); c.restore();
  },
  jinbaori(c, L, g){ // 陣羽織: 緋に金の縁、背に家紋
    if (L === 'body') { robe(c, g, 1.04, -0.32, 11, 15, '#8e2320', GOLD);
      const [x, y] = along(g, 0.62); c.strokeStyle = GOLD; c.lineWidth = 1.2; c.beginPath(); c.arc(x - 6, y, 4.2, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(x - 6, y - 4.2); c.lineTo(x - 6, y + 4.2); c.moveTo(x - 10.2, y); c.lineTo(x - 1.8, y); c.stroke(); }
  },
  kitsune(c, L, g){ // 狐の面
    if (L !== 'head') return; mask(c, g, '#f6f2ea');
    c.fillStyle = '#f6f2ea'; c.beginPath(); c.moveTo(-3, 8); c.lineTo(0, 17); c.lineTo(4, 8.5); c.moveTo(4, 9); c.lineTo(9, 15.5); c.lineTo(10, 6); c.fill();
    c.beginPath(); c.moveTo(9, 2); c.lineTo(17, -3); c.lineTo(9, -6); c.fill();
    c.strokeStyle = SHU; c.lineWidth = 1.3; c.beginPath(); c.moveTo(3, 4); c.quadraticCurveTo(7, 6, 11, 3); c.moveTo(-1, 13); c.lineTo(0.5, 9.5); c.moveTo(7, 12.5); c.lineTo(8, 8.5); c.stroke();
    c.fillStyle = SHU; c.beginPath(); c.arc(16.5, -3, 1.1, 0, 7); c.fill(); c.restore();
  },
  kabuto(c, L, g){ // 兜: 黒い鉢・後ろの錣・金の鍬形
    if (L !== 'head') return; headFrame(c, g);
    c.fillStyle = '#1d1b1f'; c.beginPath(); c.arc(0, 1, 12.5, 0, Math.PI); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-12, 1); c.lineTo(-17, -9); c.lineTo(-6, -6); c.lineTo(-2, 1); c.fill();
    c.strokeStyle = 'rgba(200,190,170,.5)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-13, -2); c.lineTo(-5, -2); c.moveTo(-15, -5.5); c.lineTo(-5, -4); c.stroke();
    c.strokeStyle = GOLD; c.lineWidth = 2; c.beginPath(); c.moveTo(8, 6); c.quadraticCurveTo(10, 18, 4, 26); c.moveTo(8, 6); c.quadraticCurveTo(16, 16, 15, 25); c.stroke();
    c.fillStyle = GOLD; c.beginPath(); c.arc(8.5, 6, 2, 0, 7); c.fill(); c.restore();
  },
  tengu_aka(c, L, g){ // 天狗の面: 赤い顔と長い鼻
    if (L !== 'head') return; mask(c, g, '#b3261e');
    c.strokeStyle = '#b3261e'; c.lineCap = 'round'; c.lineWidth = 4; c.beginPath(); c.moveTo(9, 1); c.lineTo(23, 3); c.stroke();
    c.strokeStyle = WHITE; c.lineWidth = 1.6; c.beginPath(); c.moveTo(3, 6); c.lineTo(10, 5); c.stroke();
    c.fillStyle = '#111'; c.beginPath(); c.arc(7, 3, 1.1, 0, 7); c.fill(); c.restore();
  },
  oni(c, L, g){ // 鬼の面と赤い羽織
    if (L === 'body') robe(c, g, 1.04, -0.35, 10, 16, '#6e1212', GOLD);
    if (L === 'head') { mask(c, g, '#a51d1d', '#2a0606');
      c.fillStyle = '#efe4c4'; c.beginPath(); c.moveTo(-3, 8); c.quadraticCurveTo(-6, 16, -10, 19); c.quadraticCurveTo(-3, 15, 1, 9); c.moveTo(5, 9); c.quadraticCurveTo(7, 17, 4, 21); c.quadraticCurveTo(10, 16, 9, 8); c.fill();
      c.beginPath(); c.moveTo(6, -5); c.lineTo(7, -9); c.lineTo(8, -5); c.moveTo(10, -5); c.lineTo(11, -9); c.lineTo(12, -4.5); c.fill();
      c.fillStyle = GOLD; c.beginPath(); c.ellipse(7.5, 3, 2, 1.2, -0.2, 0, 7); c.fill(); c.restore(); }
  },
  hagoromo(c, L, g){ // 月を背負う羽衣
    if (L === 'back') { const [x, y] = along(g, 0.9), R = 22;
      const gr = c.createRadialGradient(x - 6, y + 6, 4, x - 6, y + 6, R * 1.8); gr.addColorStop(0, 'rgba(255,246,210,.55)'); gr.addColorStop(1, 'rgba(255,246,210,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(x - 6, y + 6, R * 1.8, 0, 7); c.fill();
      c.fillStyle = '#f3e6b4'; c.beginPath(); c.arc(x - 6, y + 6, R, 0, 7); c.fill();
      c.fillStyle = 'rgba(14,13,16,.92)'; c.beginPath(); c.arc(x + 2, y + 10, R * 0.9, 0, 7); c.fill(); }
    if (L === 'body') { const w = Math.sin(g.fr * 0.06) * 6, [x1, y1] = along(g, 0.95), [x0, y0] = along(g, 0.1);
      c.strokeStyle = 'rgba(226,214,255,.75)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x1 - 8, y1);
      c.bezierCurveTo(x1 - 34, y1 + 14 + w, x0 - 40, y0 - 10 - w, x0 - 18, y0 - 30); c.moveTo(x1 + 6, y1 - 2); c.bezierCurveTo(x1 + 18, y1 - 20, x0 + 22, y0 + 8 + w, x0 + 10, y0 - 24); c.stroke(); }
  },
  raijin(c, L, g){ // 雷神: 背に太鼓の輪、頭に角
    if (L === 'back') { const [x, y] = along(g, 0.95), R = 30; c.strokeStyle = '#7a1f16'; c.lineWidth = 2.2; c.beginPath(); c.arc(x - 6, y + 4, R, Math.PI * 0.05, Math.PI * 1.95); c.stroke();
      for (let k = 0; k < 8; k++) { const a = Math.PI * (0.12 + k * 0.25) + Math.sin(g.fr * 0.05) * 0.04, px = x - 6 + Math.cos(a) * R, py = y + 4 + Math.sin(a) * R;
        c.fillStyle = '#b3261e'; c.beginPath(); c.arc(px, py, 5, 0, 7); c.fill(); c.fillStyle = GOLD; c.beginPath(); c.arc(px, py, 1.8, 0, 7); c.fill(); } }
    if (L === 'body') { const [x1, y1] = along(g, 0.9), [x0, y0] = along(g, 0.15); c.strokeStyle = '#e8c35a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x1 - 6, y1); c.lineTo(x0 + 6, y0); c.stroke();
      c.strokeStyle = '#141210'; c.lineWidth = 1; c.beginPath(); for (let t = 0.2; t < 0.9; t += 0.18) { const [a, b] = along(g, t); c.moveTo(a - 3, b + 2); c.lineTo(a + 3, b - 1); } c.stroke(); }
    if (L === 'head') { headFrame(c, g); c.fillStyle = '#efe4c4'; c.beginPath(); c.moveTo(-4, 9); c.quadraticCurveTo(-6, 16, -2, 20); c.lineTo(0, 9.5); c.moveTo(3, 10); c.quadraticCurveTo(4, 17, 9, 20); c.lineTo(6, 9); c.fill(); c.restore(); }
  },
  ryu_haori(c, L, g){ // 龍の羽織: 深い青緑に金の鱗
    if (L === 'body') { robe(c, g, 1.04, -0.38, 10, 16, '#123838', GOLD);
      c.strokeStyle = 'rgba(201,165,74,.75)'; c.lineWidth = 0.9; c.beginPath();
      for (let t = -0.25; t < 0.95; t += 0.14) for (let w = -6; w <= 6; w += 6) { const [a, b] = along(g, t); c.moveTo(a + w - 3, b); c.arc(a + w, b, 3, Math.PI, 0, true); } c.stroke(); }
    if (L === 'back') { const [x, y] = along(g, 0.9); c.strokeStyle = GOLD; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 4, y); c.quadraticCurveTo(x - 24, y + 16 + Math.sin(g.fr * 0.08) * 4, x - 40, y + 4); c.moveTo(x - 4, y - 3); c.quadraticCurveTo(x - 22, y - 2, x - 34, y - 14 - Math.sin(g.fr * 0.08) * 4); c.stroke(); }
  },
  jingasa(c, L, g){ // 並「藍の野良着」: 縞の藍木綿を膝上で着て、後ろの裾だけ帯に挟んで上げる（尻端折り）。細い茶の帯
    if (L !== 'body') return; const P = torso(g), sw = Math.sin(g.fr * 0.06) * 1.4;
    const AI = '#2f4560', AI_D = '#22334a', OBI = '#4e3d2c';
    c.fillStyle = AI; c.beginPath(); c.moveTo(...P(1.03, 7)); c.lineTo(...P(1.03, -8)); c.quadraticCurveTo(...P(0.4, -11), ...P(-0.12, -12 + sw));
    c.lineTo(...P(-0.32, -6 + sw)); c.lineTo(...P(-0.55, 9)); c.quadraticCurveTo(...P(0.2, 9.5), ...P(1.03, 7)); c.closePath(); c.fill();
    c.save(); c.clip(); c.strokeStyle = AI_D; c.lineWidth = 0.8; c.beginPath(); for (let w = -12; w <= 10; w += 2.6) { c.moveTo(...P(1.1, w)); c.lineTo(...P(-0.6, w)); } c.stroke(); c.restore(); // 縞
    poly(c, [P(-0.12, -12 + sw), P(0.1, -14 + sw), P(0.08, -9), P(-0.05, -8)], AI_D); // 帯に挟んだ裾
    c.lineCap = 'round'; c.strokeStyle = '#6a6660'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(...P(1.04, 0)); c.lineTo(...P(0.55, 7.5)); c.stroke();
    poly(c, [P(0.13, -12), P(0.15, 10), P(0.05, 10), P(0.03, -12)], OBI);
  },
  k_tengu(c, L, g){ // 上「鈍色の袴」: 鼠の小袖に、足首まで広がる焦茶の袴。後ろに腰板、前に襞
    const P = torso(g), sw = Math.sin(g.fr * 0.05) * 1.8;
    const NEZU = '#5b5d5a', NEZU_D = '#484a47', HAKAMA = '#3a332d', HAKAMA_D = '#2a2520';
    if (L !== 'body') return;
    poly(c, [P(1.03, 7), P(1.03, -8), P(0.1, -10), P(0.1, 9)], NEZU);
    c.lineCap = 'round'; c.strokeStyle = '#7b7a74'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(...P(1.04, -1)); c.lineTo(...P(0.5, 7.5)); c.stroke();
    c.strokeStyle = NEZU_D; c.lineWidth = 1.3; c.beginPath(); c.moveTo(...P(1.04, 1)); c.lineTo(...P(0.48, 8.5)); c.stroke();
    c.fillStyle = HAKAMA; c.beginPath(); c.moveTo(...P(0.2, -10)); c.lineTo(...P(0.2, 10)); c.quadraticCurveTo(...P(-0.6, 16), ...P(-1.24, 19 + sw));
    c.lineTo(...P(-1.26, -17 + sw)); c.quadraticCurveTo(...P(-0.5, -14), ...P(0.2, -10)); c.closePath(); c.fill();
    c.save(); c.clip(); c.strokeStyle = HAKAMA_D; c.lineWidth = 0.9; c.beginPath(); // 襞
    for (const [w0, w1] of [[6, 13], [2, 6], [-3, -4], [-7, -12]]) { c.moveTo(...P(0.15, w0)); c.lineTo(...P(-1.25, w1 + sw)); } c.stroke(); c.restore();
    poly(c, [P(0.32, -11), P(0.34, -5), P(0.12, -5), P(0.1, -11)], HAKAMA_D); // 腰板
  },
  yamabushi(c, L, g){ // 極「柿渋の裁着袴」: 鼠の小袖（袂のある袖）に、腿で膨らみ膝下で細く絞った柿渋の裁着袴。脚絆を巻く。上は短く、下が膨らむ形
    const P = torso(g), sw = Math.sin(g.fr * 0.05) * 1.2;
    const NEZU = '#55574f', NEZU_D = '#43453f', KAKI = '#74472b', KAKI_D = '#58351f', KYAHAN = '#3a3a36';
    if (L === 'arm') { sleeve(c, g, NEZU, 0.6, 15, NEZU_D); return; }
    if (L !== 'body') return;
    poly(c, [P(1.03, 7), P(1.03, -8), P(0.15, -10), P(0.15, 9)], NEZU);
    c.lineCap = 'round'; c.strokeStyle = '#6d6a60'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(...P(1.04, -1)); c.lineTo(...P(0.5, 7.5)); c.stroke();
    c.strokeStyle = NEZU_D; c.lineWidth = 1.2; c.beginPath(); c.moveTo(...P(1.04, 1)); c.lineTo(...P(0.48, 8.5)); c.stroke();
    // 裁着袴: 腿はゆったり、膝下で絞る。股の割れで二本の脚に分かれる
    c.fillStyle = KAKI; c.beginPath(); c.moveTo(...P(0.22, -10)); c.lineTo(...P(0.22, 10)); c.quadraticCurveTo(...P(-0.35, 13.5 + sw), ...P(-0.74, 9));
    c.lineTo(...P(-0.76, 2.5)); c.quadraticCurveTo(...P(-0.5, 0.5), ...P(-0.46, 0)); c.quadraticCurveTo(...P(-0.5, -0.5), ...P(-0.76, -2.5));
    c.lineTo(...P(-0.74, -9)); c.quadraticCurveTo(...P(-0.35, -13.5 - sw), ...P(0.22, -10)); c.closePath(); c.fill();
    c.strokeStyle = KAKI_D; c.lineWidth = 0.9; c.beginPath(); c.moveTo(...P(0.12, 4)); c.quadraticCurveTo(...P(-0.35, 8), ...P(-0.72, 6)); c.moveTo(...P(0.12, -4)); c.quadraticCurveTo(...P(-0.35, -8), ...P(-0.72, -6)); c.stroke(); // 襞
    poly(c, [P(0.3, -11), P(0.32, 10.5), P(0.18, 10.5), P(0.16, -11)], KAKI_D); // 腰紐
    poly(c, [P(-0.72, 2.5), P(-0.72, 9), P(-0.8, 8.5), P(-0.8, 3)], KYAHAN); poly(c, [P(-0.72, -9), P(-0.72, -2.5), P(-0.8, -3), P(-0.8, -8.5)], KYAHAN); // 膝下で絞る紐
  },
  yogarasu(c, L, g){ // 幻「深緑の十徳」: 膝丈の墨の小袖に、腰丈の深緑の紗の十徳。透ける大きな袖が前と後ろに広がる。脚は膝から下が見える
    const P = torso(g), sw = Math.sin(g.fr * 0.045) * 3, sw2 = Math.sin(g.fr * 0.045 + 1) * 2;
    const SUMI2 = '#1e1f1e', SHA = 'rgba(46,72,56,.8)', SHA_E = 'rgba(120,150,120,.35)', HIMO = '#6c6a4e';
    if (L === 'back') { c.fillStyle = SHA; c.beginPath(); c.moveTo(...P(1.0, -4)); c.lineTo(...P(1.0, -11)); c.quadraticCurveTo(...P(0.75, -27 + sw), ...P(0.15, -29 + sw));
      c.lineTo(...P(0.1, -14 + sw2)); c.quadraticCurveTo(...P(0.5, -9), ...P(1.0, -4)); c.closePath(); c.fill(); return; } // 後ろの大袖
    if (L === 'arm') { sleeve(c, g, SHA, 0.75, 22, SHA_E); return; } // 前の大袖（紗で腕が透ける）
    if (L !== 'body') return;
    poly(c, [P(1.03, 7), P(1.03, -8), P(-0.62, -10), P(-0.66, 9.5), P(0.1, 9)], SUMI2);
    c.lineCap = 'round'; c.strokeStyle = '#57524a'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(...P(1.04, -1)); c.lineTo(...P(0.5, 7.5)); c.stroke();
    c.fillStyle = SHA; c.beginPath(); c.moveTo(...P(1.06, 4)); c.lineTo(...P(1.05, -10)); c.quadraticCurveTo(...P(0.4, -14), ...P(-0.08, -15 + sw2));
    c.lineTo(...P(-0.1, 2 + sw2 * 0.5)); c.quadraticCurveTo(...P(0.5, 3), ...P(1.06, 4)); c.closePath(); c.fill();
    c.save(); c.clip(); c.strokeStyle = SHA_E; c.lineWidth = 0.5; c.beginPath(); for (let w = -15; w <= 4; w += 1.8) { c.moveTo(...P(1.1, w)); c.lineTo(...P(-0.2, w - 1)); } c.stroke(); c.restore(); // 紗の目
    c.strokeStyle = HIMO; c.lineWidth = 1.2; c.beginPath(); c.moveTo(...P(0.6, 3.5)); c.quadraticCurveTo(...P(0.45, 6.5), ...P(0.35, 5)); c.stroke(); // 十徳の紐
  },
  yata_kan(c, L, g){ // 絶: 鉄紺の着流しに角帯、墨の長羽織。羽織の袂だけが後ろへ長く垂れて揺れる（左右非対称）。白も持ち主の色も使わない
    const P = torso(g), sw = Math.sin(g.fr * 0.05) * 2.4, sw2 = Math.sin(g.fr * 0.05 + 0.8) * 1.6;
    const KON = '#26313f', KON_D = '#1a222d', HAORI = '#1d1c21', HAORI_E = '#34323a', ERI = '#7d6f52', HANERI = '#55524c', OBI = '#5b4632', OBI_D = '#3f3022';
    if (L === 'back') { // 羽織の後ろの袂: 肩から垂れて、裾がゆっくり揺れる
      c.fillStyle = HAORI; c.beginPath(); c.moveTo(...P(0.98, -3)); c.lineTo(...P(0.98, -10)); c.quadraticCurveTo(...P(0.55, -19 + sw2), ...P(0.18, -20 + sw2));
      c.lineTo(...P(0.12, -12 + sw2)); c.quadraticCurveTo(...P(0.5, -8), ...P(0.98, -3)); c.closePath(); c.fill();
      c.strokeStyle = HAORI_E; c.lineWidth = 0.8; c.beginPath(); c.moveTo(...P(0.18, -20 + sw2)); c.lineTo(...P(0.12, -12 + sw2)); c.stroke();
    }
    if (L === 'body') {
      // 着流し: 肩から足首まで。裾は前へ少し開く
      c.fillStyle = KON; c.beginPath(); c.moveTo(...P(1.03, 7)); c.lineTo(...P(1.03, -8)); c.quadraticCurveTo(...P(0.2, -11), ...P(-1.22, -12 + sw * 0.5));
      c.lineTo(...P(-1.24, 11 + sw)); c.quadraticCurveTo(...P(-0.4, 9), ...P(0.1, 9)); c.closePath(); c.fill();
      c.strokeStyle = KON_D; c.lineWidth = 1; c.beginPath(); c.moveTo(...P(0.05, 8)); c.quadraticCurveTo(...P(-0.6, 9), ...P(-1.22, 7 + sw)); c.stroke(); // 前の合わせ
      // 衿: 半衿と、その上に重ねた衿（右前）
      c.lineCap = 'round'; c.strokeStyle = HANERI; c.lineWidth = 2.6; c.beginPath(); c.moveTo(...P(1.04, -1)); c.lineTo(...P(0.52, 7.5)); c.stroke();
      c.strokeStyle = ERI; c.lineWidth = 1.4; c.beginPath(); c.moveTo(...P(1.04, 1)); c.lineTo(...P(0.5, 8.5)); c.stroke();
      // 墨の長羽織: 前は開いて着物がのぞき、後ろは腿まで
      c.fillStyle = HAORI; c.beginPath(); c.moveTo(...P(1.06, 3)); c.lineTo(...P(1.05, -9)); c.quadraticCurveTo(...P(0.1, -13), ...P(-0.5, -13 + sw * 0.4));
      c.lineTo(...P(-0.55, -4 + sw * 0.4)); c.quadraticCurveTo(...P(0.1, 1), ...P(0.45, 2)); c.quadraticCurveTo(...P(0.8, 2.5), ...P(1.06, 3)); c.closePath(); c.fill();
      c.strokeStyle = HAORI_E; c.lineWidth = 0.9; c.beginPath(); c.moveTo(...P(1.0, 2.5)); c.quadraticCurveTo(...P(0.5, 1.5), ...P(-0.52, -3.5 + sw * 0.4)); c.stroke(); // 羽織の前の縁
      // 角帯（羽織の下から前にだけ見える）と、後ろの結び
      poly(c, [P(0.17, -2), P(0.19, 9.5), P(0.03, 9.5), P(0.01, -2)], OBI);
      c.strokeStyle = OBI_D; c.lineWidth = 0.7; c.beginPath(); c.moveTo(...P(0.1, -2)); c.lineTo(...P(0.11, 9.5)); c.stroke();
    }
  }
};

function draw(c, id, layer, g){ const f = id && DRAW[id]; if (f) f(c, layer, g); }
/* いつもの鉢巻（朱・藍の色）: 額に巻いて後ろへなびく。衣装の鉢巻と同じ位置。衣装が鉢巻なら巻かない */
function plainBand(c, id, g, col){ if (id && LIST[id] && (LIST[id].band || LIST[id].dress)) return; band(c, g, col, true); }

/* 立ち姿の剣士に着せて描く（ショップ・衣装を選ぶ画面の見本）。x,y = 足元、s = 大きさ（1 で背の高さ ~90px） */
function figure(c, x, y, s, id, fr, ink, pose){ // pose: { am: 腕の角度, sa: 刀の角度（度）, flip: -1 で左向き, lunge: 前へ踏み込む px }
  ink = ink || '#141512'; fr = fr || 0;
  c.save(); c.translate(x + (pose && pose.lunge ? pose.lunge * s * (pose.flip || 1) : 0), y); c.scale(s * (pose && pose.flip === -1 ? -1 : 1), -s);
  const hx = 0, hy = 56 + Math.sin(fr * 0.08) * 0.6, lean = 6 * Math.PI / 180;
  const shx = hx + Math.sin(lean) * 44, shy = hy + Math.cos(lean) * 44, hcx = shx + Math.sin(lean) * 15, hcy = shy + Math.cos(lean) * 15;
  const g = { hx, hy, shx, shy, hcx, hcy, lean, fr, ink, col: SHU };
  draw(c, id, 'back', g);
  c.strokeStyle = ink; c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = 5.5; c.beginPath(); c.moveTo(hx, hy); c.lineTo(-10, 28); c.lineTo(-16, 0); c.moveTo(hx, hy); c.lineTo(12, 28); c.lineTo(18, 0); c.stroke();
  c.lineWidth = 7; c.beginPath(); c.moveTo(hx, hy); c.lineTo(shx, shy); c.stroke();
  draw(c, id, 'body', g);
  if (!(id && LIST[id] && LIST[id].dress)) { c.strokeStyle = SHU; c.lineWidth = 6; c.beginPath(); c.moveTo(hx - 6, hy + 4); c.lineTo(hx + 7, hy + 6); c.stroke(); } // dress の衣装は帯の代わりに組紐を自分で描く
  c.fillStyle = ink; c.beginPath(); c.arc(hcx, hcy, 10.5, 0, Math.PI * 2); c.fill();
  plainBand(c, id, g, SHU); // いつもの朱の鉢巻（鉢巻の衣装なら巻かない、笠や面はこの上）
  draw(c, id, 'head', g);
  const am = (pose ? pose.am : -30) * Math.PI / 180, hnx = shx + Math.cos(am) * 30, hny = shy + Math.sin(am) * 30, sa = (pose ? pose.sa : 25) * Math.PI / 180;
  c.strokeStyle = ink; c.lineWidth = 5; c.beginPath(); c.moveTo(shx, shy); c.lineTo(hnx, hny); c.stroke();
  g.ex = (shx + hnx) / 2; g.ey = (shy + hny) / 2; g.wx = hnx; g.wy = hny; draw(c, id, 'arm', g); // 袖
  c.strokeStyle = '#e8e6df'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(hnx, hny); c.lineTo(hnx + Math.cos(sa) * 70, hny + Math.sin(sa) * 70); c.stroke();
  c.restore();
}

/* 着ている衣装をサーバーから（ネット対戦の相手にも着せる）。ids の順に [衣装id|null] を返す */
const CACHE = {};
function load(ids){
  const N = root.IssenNet; ids = (ids || []).filter(Boolean);
  if (!N || !N.sb || !N.user || !ids.length) return Promise.resolve(ids.map(id => CACHE[id] || null));
  return N.sb.rpc('costumes_of', { p_ids: ids }).then(({ data, error }) => { if (!error && data) ids.forEach(id => { CACHE[id] = data[id] || null; }); return ids.map(id => CACHE[id] || null); }, () => ids.map(id => CACHE[id] || null));
}
function mine(){ try { return localStorage.getItem('issen-costume') || null; } catch (e) { return null; } }
root.IssenCostume = { LIST, draw, plainBand, figure, load, mine, CACHE };
})(typeof window !== 'undefined' ? window : globalThis);
