/* 絶の刀の抜刀（対戦に入るとき、立ち合いの前に一度だけ流すカットイン）
   一閃（js/game.js）と新・一閃・八咫降臨（js/action/app.js）で同じ絵を使う。絶の刀にだけ付ける。
   刀身の向きは刀帳にそろえる: 刃が上。桜華の絵は元は刃が下なので上下を返す（flip）、八咫と市販の木刀の絵は元から刃が上。
   市販の木刀の鞘は透明なフィルム: 鞘の絵は無く、フィルム越しに木刀が見えたまま、フィルムだけが滑り落ちる。
   IssenZetsuIntro.draw(cx, W, H, t, id, o)  t = 0〜LEN のコマ（60コマ = 1秒）、o = { who: 上に出す名, col: その色 } */
(function (root) {
  'use strict';
  const LEN = 110, KW = 900, KH = 106, MOUTH = 226;
  const ART = {
    ouka: { mei: '桜華', flip: true, src: 'assets/katana_ouka.png', saya: 'assets/katana_ouka_saya.png',
      bg: ['#050102', '#3a0610'], glow: 'rgba(255,110,150,.9)', name: '#fff2f5', shadow: 'rgba(200,20,40,1)', seal: ['#8e0f22', '#ffe6ec', null],
      parts: 'petal', pc: ['#c2193a', '#f6c3d1', '#f2a3b9', '#8e0f22'] },
    yata: { mei: '八咫', flip: false, src: 'assets/katana_yata.png?v=3', saya: 'assets/katana_yata_saya.png?v=3',
      bg: ['#020203', '#2a2a30'], glow: 'rgba(255,255,255,.85)', name: '#ffffff', shadow: 'rgba(255,255,255,.9)', seal: ['#0a0a0c', '#f4f4f6', 'rgba(255,255,255,.85)'],
      parts: 'feather', pc: ['#f8f8fb', '#0c0c0f'] },
    bokuto: { mei: '市販の木刀', flip: false, src: 'assets/katana_bokuto.png', saya: null,
      bg: ['#040805', '#1f3a1c'], glow: 'rgba(170,220,130,.8)', name: '#eef6e2', shadow: 'rgba(110,170,80,1)', seal: ['#2f5a2a', '#e8f2dc', null],
      parts: 'leaf', pc: ['#7fae55', '#a8d680', '#4e7f36', '#c8e6a4'] }
  };
  const IMG = {};
  function img(src){ if (!src) return null; if (!IMG[src]) { IMG[src] = new Image(); IMG[src].src = src; } return IMG[src]; }
  const ok = i => i && i.complete && i.naturalWidth;
  // 舞うものの種（毎回同じ並び）
  const SEED = []; { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 160; i++) SEED.push({ x: r(), y: r(), s: 1 + r() * 2, r: r() * 6 }); }
  const has = id => !!ART[id];
  // 先に絵を読んでおく（対戦の画面を開いたときに呼ぶ）
  function preload(ids){ (ids || Object.keys(ART)).forEach(id => { const a = ART[id]; if (a) { img(a.src); img(a.saya); } }); }

  function part(cx, a, q, i, x, y, t){
    const s = q.s;
    cx.save(); cx.translate(x, y); cx.rotate(q.r + t * 0.05);
    if (a.parts === 'feather') { // 烏の羽: 白と黒
      cx.fillStyle = a.pc[i % 2]; cx.beginPath(); cx.ellipse(0, 0, 9 + s * 3, 2.2 + s * 0.8, 0, 0, Math.PI * 2); cx.fill();
      cx.strokeStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.35)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(-10 - s * 3, 0); cx.lineTo(10 + s * 3, 0); cx.stroke();
    } else if (a.parts === 'leaf') { // 青葉: 葉と葉脈
      cx.scale(1, Math.cos(q.r * 1.3 + t * 0.07)); cx.fillStyle = a.pc[i % a.pc.length];
      cx.beginPath(); cx.moveTo(-7 - s * 2, 0); cx.quadraticCurveTo(0, -4 - s, 7 + s * 2, 0); cx.quadraticCurveTo(0, 4 + s, -7 - s * 2, 0); cx.fill();
      cx.strokeStyle = 'rgba(20,40,14,.45)'; cx.lineWidth = 0.8; cx.beginPath(); cx.moveTo(-7 - s * 2, 0); cx.lineTo(7 + s * 2, 0); cx.stroke();
    } else { // 桜の花びら
      cx.fillStyle = a.pc[i % a.pc.length]; cx.beginPath(); cx.ellipse(0, 0, 4 + s * 2, 2 + s, 0, 0, Math.PI * 2); cx.fill();
    }
    cx.restore();
  }

  function draw(cx, W, H, t, id, o){
    const a = ART[id] || ART.ouka; o = o || {};
    const s = Math.min(W, H), fin = t > LEN - 16 ? Math.max(0, (LEN - t) / 16) : 1, inA = Math.min(1, t / 6);
    const DISPLAY = o.font || '"Shippori Mincho","Yu Mincho","Hiragino Mincho ProN",serif';
    cx.save(); cx.globalAlpha = fin * inA;
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a.bg[0]); g.addColorStop(0.5, a.bg[1]); g.addColorStop(1, a.bg[0]); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    const kw = Math.min(W * 0.92, s * 2.2), kh = kw * KH / KW, cy = H * 0.5, x0 = (W - kw) / 2;
    const pull = Math.max(0, Math.min(1, (t - 26) / 22)), ease = 1 - Math.pow(1 - pull, 3);
    const B = img(a.src), S = img(a.saya);
    cx.save(); // 刃が上: 桜華は絵の上下を返す（刀帳と同じ向き）
    if (a.flip) { cx.translate(0, cy); cx.scale(1, -1); cx.translate(0, -cy); }
    if (!a.saya) { // 市販の木刀: 透明なフィルム越しに、初めから木刀が見えている
      if (ok(B)) { cx.save(); cx.shadowColor = a.glow; cx.shadowBlur = 14 + 26 * ease; cx.drawImage(B, x0 + ease * kw * 0.04, cy - kh / 2, kw, kh); cx.restore(); }
      if (pull < 1) { const fx = x0 + kw * MOUTH / KW + pull * kw * 0.5, fw = kw * (1 - MOUTH / KW) * 0.98, fy = cy - kh * 0.5, fh = kh * 0.92;
        cx.save(); cx.globalAlpha = fin * inA * (1 - pull);
        cx.fillStyle = 'rgba(235,245,240,.16)'; cx.beginPath(); cx.roundRect ? cx.roundRect(fx, fy, fw, fh, fh / 2) : cx.rect(fx, fy, fw, fh); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.55)'; cx.fillRect(fx + fh * 0.4, fy + fh * 0.16, fw - fh * 0.8, 1.5);
        cx.fillStyle = 'rgba(255,255,255,.22)'; cx.fillRect(fx + fh * 0.4, fy + fh * 0.78, fw - fh * 0.8, 1);
        cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1; cx.beginPath(); cx.roundRect ? cx.roundRect(fx, fy, fw, fh, fh / 2) : cx.rect(fx, fy, fw, fh); cx.stroke();
        cx.restore(); }
    } else {
      // 鞘から刃が抜けていく（鯉口から先は鞘の中なので、抜けた分だけ刃を見せる）
      if (ok(B)) { const show = MOUTH / KW + (1 - MOUTH / KW) * ease;
        cx.save(); cx.shadowColor = a.glow; cx.shadowBlur = 20 + 30 * ease; cx.beginPath(); cx.rect(x0 - 10, cy - kh * 2, kw * show + 10, kh * 4); cx.clip(); cx.drawImage(B, x0 + ease * kw * 0.04, cy - kh / 2, kw, kh); cx.restore(); }
      if (ok(S) && pull < 1) { cx.save(); cx.globalAlpha = fin * inA * (1 - pull * 0.7); cx.beginPath(); cx.rect(x0 + kw * MOUTH / KW, cy - kh * 2, kw, kh * 4); cx.clip(); cx.drawImage(S, x0 + pull * kw * 0.5, cy - kh / 2 + 2, kw, kh); cx.restore(); }
    }
    cx.restore();
    if (t >= 46 && t < 56) { cx.globalAlpha = (56 - t) / 10 * fin; cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.globalAlpha = fin; }
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    if (t > 8 && o.who) { cx.globalAlpha = Math.min(1, (t - 8) / 10) * fin; cx.font = `${Math.round(s * 0.05)}px ${DISPLAY}`; cx.fillStyle = o.col || a.name; cx.fillText(o.who + 'の刀', W / 2, H * 0.2); }
    if (t > 50) { const al = Math.min(1, (t - 50) / 10) * fin, sc = 1 + Math.max(0, (60 - t) / 10) * 0.5, fs = Math.round(s * (a.mei.length > 3 ? 0.11 : 0.16) * sc);
      cx.globalAlpha = al; cx.shadowColor = a.shadow; cx.shadowBlur = 30; cx.font = `${fs}px ${DISPLAY}`; cx.fillStyle = a.name; cx.fillText(a.mei, W / 2, H * 0.78);
      cx.shadowBlur = 0; const r = s * 0.05, sx = W / 2 + Math.max(s * 0.2, cx.measureText(a.mei).width / sc / 2 + s * 0.04);
      cx.fillStyle = a.seal[0]; cx.fillRect(sx, H * 0.78 - r, r * 2, r * 2);
      if (a.seal[2]) { cx.strokeStyle = a.seal[2]; cx.lineWidth = 1.5; cx.strokeRect(sx, H * 0.78 - r, r * 2, r * 2); }
      cx.fillStyle = a.seal[1]; cx.font = `${Math.round(r * 1.5)}px ${DISPLAY}`; cx.fillText('絶', sx + r, H * 0.78 + 1); }
    cx.restore();
    if (t > 46) { const n = Math.min(SEED.length, (t - 46) * 6); cx.save();
      for (let i = 0; i < n; i++) { const q = SEED[i]; cx.globalAlpha = 0.85 * fin; part(cx, a, q, i, q.x * W + Math.sin(t * 0.04 + i) * 12, ((q.y + t * 0.004 * q.s) % 1) * H, t); }
      cx.restore(); }
  }
  root.IssenZetsuIntro = { LEN, draw, has, preload, mei: id => (ART[id] || {}).mei };
})(typeof window !== 'undefined' ? window : this);
