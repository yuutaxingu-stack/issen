/* =====================================================================
   一閃 衣装（イベント「八咫降臨」のボスの装束。2026-11-29）
   棒人間の上に重ねて描く。座標は剣士の足元が原点、+x が前、+y が上（新・一閃の drawFighter と同じ）。
   layer: 'back'（体の後ろ: 羽・日輪）/ 'body'（胴の上: 羽織・袈裟）/ 'head'（頭の上: 笠・面）
   g: { hx, hy 腰, shx, shy 肩, hcx, hcy 頭, lean 体の傾き(ラジアン), fr フレーム, ink 墨の色 }
   ===================================================================== */
(function(root){
'use strict';
const LIST = {
  jingasa:   { name: '烏の陣笠',   tier: '並' },
  k_tengu:   { name: '烏天狗',     tier: '上' },
  yamabushi: { name: '黒羽の山伏', tier: '極' },
  yogarasu:  { name: '夜烏',       tier: '幻' },
  yata_kan:  { name: '日輪の冠',   tier: '絶' }
};
const BLACK = '#17161a', CROW = '#232129', SHEEN = 'rgba(120,130,170,.55)', GOLD = '#c9a54a', SHU = '#c8372d', WHITE = '#f4f1ea';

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

const DRAW = {
  jingasa(c, L, g){ // 並: 黒い陣笠と朱の紐
    if (L !== 'head') return;
    c.save(); c.translate(g.hcx, g.hcy); c.rotate(-g.lean * 0.6);
    c.fillStyle = BLACK; c.beginPath(); c.moveTo(-21, 4); c.quadraticCurveTo(0, 20, 21, 4); c.quadraticCurveTo(0, 9, -21, 4); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-15, 6); c.quadraticCurveTo(0, 16, 15, 6); c.stroke();
    c.fillStyle = GOLD; c.beginPath(); c.arc(0, 12.5, 2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = SHU; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-6, 5); c.lineTo(-3, -9); c.moveTo(6, 5); c.lineTo(3, -9); c.stroke();
    c.restore();
  },
  k_tengu(c, L, g){ // 上: 烏天狗の面と結袈裟
    if (L === 'body') { const [x1, y1] = along(g, 0.75), [x2, y2] = along(g, 0.45);
      c.strokeStyle = WHITE; c.lineWidth = 2; c.beginPath(); c.moveTo(g.shx - 4, g.shy); c.lineTo(x2 + 5, y2); c.stroke();
      pompom(c, x1 + 5, y1, 3.6, '#e9e4d8'); pompom(c, x2 + 6, y2, 3.6, '#e9e4d8'); }
    if (L === 'head') { beak(c, g, 22, '#2a2620', GOLD);
      c.save(); c.translate(g.hcx, g.hcy); c.rotate(-g.lean * 0.6); c.fillStyle = BLACK; c.fillRect(-3, 9, 7, 5); c.restore(); }
  },
  yamabushi(c, L, g){ // 極: 頭襟と黒い鈴懸、白い梵天
    if (L === 'body') { robe(c, g, 1.02, -0.25, 9, 13, CROW, 'rgba(255,255,255,.25)');
      const [x1, y1] = along(g, 0.8), [x2, y2] = along(g, 0.55), [x3, y3] = along(g, 0.3);
      pompom(c, x1 + 7, y1, 3.8, WHITE); pompom(c, x2 + 8, y2, 3.8, WHITE); pompom(c, x3 + 8, y3, 3.8, WHITE); }
    if (L === 'head') { c.save(); c.translate(g.hcx, g.hcy); c.rotate(-g.lean * 0.6);
      c.fillStyle = BLACK; c.beginPath(); c.moveTo(-2, 9); c.lineTo(8, 9); c.lineTo(6, 17); c.lineTo(0, 17); c.closePath(); c.fill();
      c.strokeStyle = WHITE; c.lineWidth = 0.8; c.stroke(); c.restore(); }
  },
  yogarasu(c, L, g){ // 幻: 黒羽織と烏の面、背に羽
    if (L === 'back') { const [x, y] = along(g, 0.85); wing(c, x - 4, y, 46, g.fr, CROW, SHEEN, 6); }
    if (L === 'body') robe(c, g, 1.04, -0.35, 10, 16, BLACK, '#6b6e8f');
    if (L === 'head') { beak(c, g, 20, BLACK, '#6b6e8f');
      c.save(); c.translate(g.hcx, g.hcy); c.rotate(-g.lean * 0.6);
      for (let k = 0; k < 4; k++) feather(c, -6, 8, 14 + k * 2, Math.PI * (0.62 + k * 0.08), CROW, SHEEN);
      c.restore(); }
  },
  yata_kan(c, L, g){ // 絶: 日輪の冠（欠けた黒い日と真珠色の光）と、白黒の羽織
    if (L === 'back') {
      const [x, y] = along(g, 0.9); wing(c, x - 4, y, 54, g.fr, CROW, SHEEN, 7);
      c.save(); c.translate(g.hcx - 3, g.hcy + 3);
      const pulse = 0.85 + Math.sin(g.fr * 0.05) * 0.15, R = 19;
      const gr = c.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.9);
      gr.addColorStop(0, 'rgba(255,252,240,.95)'); gr.addColorStop(0.35, `rgba(240,236,255,${0.55 * pulse})`); gr.addColorStop(1, 'rgba(240,236,255,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(0, 0, R * 1.9, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#0b0a0d'; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,250,235,.95)'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, R + 0.5, 0, Math.PI * 2); c.stroke();
      c.restore();
    }
    if (L === 'body') { robe(c, g, 1.04, -0.38, 10, 17, WHITE, BLACK); robe(c, g, 1.04, -0.38, 4, 6, BLACK, null);
      const [x, y] = along(g, -0.3); for (let k = 0; k < 3; k++) feather(c, x - 6 + k * 6, y, 12, -Math.PI * (0.45 + k * 0.05), BLACK, SHEEN); }
    if (L === 'head') { c.save(); c.translate(g.hcx, g.hcy); c.rotate(-g.lean * 0.6);
      c.fillStyle = GOLD; c.fillRect(-8, 7, 16, 3);
      for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(k * 6 - 2.5, 10); c.lineTo(k * 6, 16 - Math.abs(k) * 2); c.lineTo(k * 6 + 2.5, 10); c.fill(); }
      c.restore(); }
  }
};

function draw(c, id, layer, g){ const f = id && DRAW[id]; if (f) f(c, layer, g); }

/* 立ち姿の剣士に着せて描く（ショップ・衣装を選ぶ画面の見本）。x,y = 足元、s = 大きさ（1 で背の高さ ~90px） */
function figure(c, x, y, s, id, fr, ink){
  ink = ink || '#141512'; fr = fr || 0;
  c.save(); c.translate(x, y); c.scale(s, -s);
  const hx = 0, hy = 56 + Math.sin(fr * 0.08) * 0.6, lean = 6 * Math.PI / 180;
  const shx = hx + Math.sin(lean) * 44, shy = hy + Math.cos(lean) * 44, hcx = shx + Math.sin(lean) * 15, hcy = shy + Math.cos(lean) * 15;
  const g = { hx, hy, shx, shy, hcx, hcy, lean, fr, ink };
  draw(c, id, 'back', g);
  c.strokeStyle = ink; c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = 5.5; c.beginPath(); c.moveTo(hx, hy); c.lineTo(-10, 28); c.lineTo(-16, 0); c.moveTo(hx, hy); c.lineTo(12, 28); c.lineTo(18, 0); c.stroke();
  c.lineWidth = 7; c.beginPath(); c.moveTo(hx, hy); c.lineTo(shx, shy); c.stroke();
  draw(c, id, 'body', g);
  c.strokeStyle = SHU; c.lineWidth = 6; c.beginPath(); c.moveTo(hx - 6, hy + 4); c.lineTo(hx + 7, hy + 6); c.stroke();
  c.fillStyle = ink; c.beginPath(); c.arc(hcx, hcy, 10.5, 0, Math.PI * 2); c.fill();
  draw(c, id, 'head', g);
  const am = -30 * Math.PI / 180, hnx = shx + Math.cos(am) * 30, hny = shy + Math.sin(am) * 30, sa = 25 * Math.PI / 180;
  c.strokeStyle = ink; c.lineWidth = 5; c.beginPath(); c.moveTo(shx, shy); c.lineTo(hnx, hny); c.stroke();
  c.strokeStyle = '#e8e6df'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(hnx, hny); c.lineTo(hnx + Math.cos(sa) * 70, hny + Math.sin(sa) * 70); c.stroke();
  c.restore();
}

root.IssenCostume = { LIST, draw, figure };
})(typeof window !== 'undefined' ? window : globalThis);
