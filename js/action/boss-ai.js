/* =====================================================================
   一閃（新・一閃） イベント「八咫降臨」絶のボス「八咫」の連撃（2026-11-29 ユーザーの指定）
   計算（sim.js）は入力だけで決まるので、盤面を写して先を読み、つながる入力の時機と向きを探してから実行する。
   相手は「何もしない」と見込む。当たって硬直している間は相手は動けないので、つながる連撃はそのまま決まる。
   実際の盤面が見込みとずれたら（相手が抜け出したら）、その連撃はやめて普段の動きに戻る。

   ・中央で地上の相手に弱斬りが当たったら: 弱斬り三段 → 上斬り → 羽跳を二度当てる
   ・中央で空中の相手が近いとき: ダッシュ斬りか上斬りで狩る
   ・端で地上の相手に当たったら: 弱斬り三段 → 壁に跳ね返る相手へ弱斬りを当て続け（お手玉）、跳ね上がりが大きくなったら羽跳で締める
   ・弱斬りの先端が届く間合いで当たったら（つながるときだけ）: 弱斬り三段 → 少し遅らせて羽跳の一度目だけ →
     浮いた相手に弱斬り三段 → 端まで運べたら端のお手玉へ
   ===================================================================== */
(function(root){
'use strict';
const A = root.IssenAction || (typeof require === 'function' ? require('./sim.js') : null);
const FP = A.FP, MV = A.MV;
const I = o => Object.assign({}, A.NOIN, o || {});
const sgn = v => v > 0 ? 1 : v < 0 ? -1 : 0;
function clone(s){ const n = new A.Sim(s.opts); Object.assign(n, structuredClone(Object.assign({}, s))); n.ev = []; return n; }

const EDGE = 300;          // 壁からこの距離（px）までを「端」とする
const JUGGLE_TOP = 150;    // お手玉: 相手がこの高さ（px）より上まで跳ねたら羽跳で締める
const STUNNED = { hit: 1, tumble: 1 };
// 端のお手玉と先端の連撃は、いまの技の数値ではつながらない（2026-11-29 調べ）。数値が決まるまで読まない
const OPT = { juggle: false, tip: false };

/* 盤面 s を写し、ボス（b）に policy(k, s) の入力を与えて最大 n コマ進める。相手は何もしない。
   until(s, hits) が true を返したらそこで止める。返す: { s, inputs, hits, ok } */
function run(s0, b, policy, n, until){
  const s = clone(s0), inputs = [], hits = [], pred = [];
  for (let k = 0; k < n; k++) {
    const ib = policy(k, s) || I(), arr = [];
    arr[b] = ib; arr[1 - b] = I();
    inputs.push(ib); s.step(arr);
    for (const e of s.ev) if (e.t === 'hit' && e.by === b) hits.push(Object.assign({ k }, e));
    s.ev = [];
    const o = s.p[1 - b]; pred.push([o.x, o.y, o.st]);
    if (s.over) return { s, inputs, hits, pred, ok: until ? !!until(s, hits) : true, over: true };
    if (until && until(s, hits)) return { s, inputs, hits, pred, ok: true };
  }
  return { s, inputs, hits, pred, ok: !until };
}
const join = (a, b) => ({ s: b.s, inputs: a.inputs.concat(b.inputs), hits: a.hits.concat(b.hits), pred: a.pred.concat(b.pred), over: b.over });
const EMPTY = s => ({ s, inputs: [], hits: [], pred: [] });

function dirKeys(dx, dy){ const o = {}; if (dx > 0) o.R = 1; if (dx < 0) o.L = 1; if (dy > 0) o.U = 1; if (dy < 0) o.D = 1; return o; }
const towardOf = (s, b) => sgn(s.p[1 - b].x - s.p[b].x) || s.p[b].face;
// 次の一手が「つながった」か: その技が当たり、連撃の数が増えている
const landed = (mvs, c0) => (s, hits) => hits.some(h => mvs.includes(h.mv) && h.combo > c0);
function nearWall(s, b){ const o = s.p[1 - b], d = towardOf(s, b); return d > 0 ? (A.WALL_R - o.x) / FP < EDGE : (o.x - A.WALL_L) / FP < EDGE; }

/* 一つの技を、押す時機 d を 0..dmax で早い順に試し、つながった最初のものを返す */
function tryPress(st, b, make, mvs, dmax, n){
  const c0 = st.s.p[b].combo;
  for (let d = 0; d <= dmax; d++) {
    const r = run(st.s, b, make(d), n || 60, landed(mvs, c0));
    if (r.ok && !r.over) return join(st, r);
    if (r.ok && r.over) return Object.assign(join(st, r), { over: true });
  }
  return null;
}
// 斬（向きなし）を d コマ目に押す。walk = 押す前に歩く向き（1 相手へ / 0 / -1 離れる）
const pressA = (b, walk) => d => (k, s) => k < d ? (walk ? dirKeys(walk * towardOf(s, b), 0) : I()) : k === d ? I({ A: 1 }) : I();
const pressC = (b, c) => d => (k, s) => k === d ? I({ C: c }) : I();

/* 弱斬りの二段目・三段目 */
function chain(st, b){
  let r = tryPress(st, b, pressA(b, 0), ['jab2'], 14);
  if (!r || r.over) return r;
  return tryPress(r, b, pressA(b, 0), ['jab3'], 16);
}
/* 羽跳: d コマ目に技スティック上、一度目の向き d1、二度目の向き d2（null なら一度で止める） */
function haneP(b, d, d1, d2){
  return (k, s) => {
    const p = s.p[b], t = towardOf(s, b);
    if (k < d) return I();
    if (k === d) return I(Object.assign({ K: 'u' }, dirKeys(d1[0] * t, d1[1])));
    if (p.st !== 'atk' || p.mv !== 'hane') return I();
    const f = p.mvf, m = MV.hane;
    if (f < m.s) return I(dirKeys(d1[0] * t, d1[1]));
    if (d2 && f >= m.s + 9 && f < m.s + 14) return I(dirKeys(d2[0] * t, d2[1]));
    return I();
  };
}
const D8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [1, -1], [-1, -1], [0, -1]];
function hane(st, b, two, dmax){
  const c0 = st.s.p[b].combo, firsts = [[1, 1], [0, 1], [1, 0]];
  for (let d = 0; d <= (dmax || 10); d++) for (const d1 of firsts) {
    for (const d2 of two ? D8.filter(q => q[0] !== d1[0] || q[1] !== d1[1]) : [null]) {
      const r = run(st.s, b, haneP(b, d, d1, d2), 70, (s, hits) => {
        const hs = hits.filter(h => (h.mv === 'hane' || h.mv === 'haneX') && h.combo > c0);
        return two ? hs.length >= 2 : hs.length >= 1;
      });
      if (r.ok) return join(st, r);
    }
  }
  return null;
}
/* 羽跳の一度目だけの後、地上に降りるまで待つ（相手は浮いている） */
function waitLand(st, b){
  const r = run(st.s, b, () => I(), 60, s => s.p[b].ground && (s.p[b].st === 'idle' || s.p[b].st === 'walk'));
  return r.ok ? join(st, r) : null;
}
/* 弱斬り一段目を当て直す（歩いて間合いを合わせる） */
function jab1(st, b, dmax){
  for (let d = 0; d <= (dmax || 24); d++) for (const w of [0, 1, -1]) {
    const r = tryPress(st, b, () => pressA(b, w)(d), ['jab1'], 0, 50);
    if (r) return r;
  }
  return null;
}

/* 端のお手玉: 弱斬りを当て続け、高く跳ねたら羽跳で締める */
function juggle(st, b){
  let cur = st;
  for (let n = 0; n < 12; n++) {
    const o = cur.s.p[1 - b];
    if (cur.s.over) return cur;
    if (o.y / FP > JUGGLE_TOP || n >= 8) { const f = hane(cur, b, true, 14) || hane(cur, b, false, 14); return f || cur; }
    const r = jab1(cur, b, 20);
    if (!r) { const f = hane(cur, b, true, 14) || hane(cur, b, false, 14); return f || cur; }
    cur = r;
  }
  return cur;
}
/* 弱斬りの一段目が当たった瞬間に、どの連撃にするか決めて入力を全部作る */
function planAfterJab(s, b){
  const st = EMPTY(s);
  const ch = chain(st, b);
  if (!ch) return null;
  if (ch.over) return ch;
  if (OPT.juggle && nearWall(ch.s, b)) return juggle(ch, b);
  // 先端の間合い: 遅らせ羽跳（一度目）→ 弱斬り三段 → 端ならお手玉
  const tip = !OPT.tip ? null : (() => {
    const h = hane(ch, b, false, 20); if (!h || h.over) return h;
    const l = waitLand(h, b); if (!l) return null;
    const j = jab1(l, b, 16); if (!j || j.over) return j;
    const c = chain(j, b); if (!c || c.over) return c;
    return nearWall(c.s, b) ? juggle(c, b) : c;
  })();
  if (tip && tip.hits.length >= 8) return tip;
  // 中央: 上斬り → 羽跳を二度
  const u = tryPress(ch, b, pressC(b, 'u'), ['utilt'], 18);
  if (u && !u.over) return hane(u, b, true, 12) || u;
  return u || ch;
}
/* 中央で空中の相手を狩る: 上斬りかダッシュ斬りの、当たる方 */
function planAntiAir(s, b){
  const st = EMPTY(s), c0 = s.p[b].combo;
  const tries = [
    d => (k, q) => k === d ? I({ C: 'u' }) : I(),
    d => (k, q) => { const t = towardOf(q, b); return k < d ? I(Object.assign({ F: k === 0 ? 1 : 0 }, dirKeys(t, 0))) : k === d ? I({ A: 1 }) : I(); }
  ];
  for (let d = 0; d <= 8; d++) for (let t = 0; t < tries.length; t++) {
    const r = run(s, b, tries[t](t ? d + 2 : d), 30, landed(['utilt', 'dashatk'], -1));
    if (r.ok) return join(st, r);
  }
  return null;
}

/* ---------- 実行 ---------- */
function BossAI(b){ this.b = b; this.plan = null; this.k = 0; this.cool = 0; this.lastJab = -1; }
BossAI.prototype.reset = function(){ this.plan = null; this.cool = 0; };
/* 毎コマ呼ぶ。入力を返せば連撃の途中、null なら普段の動き（app.js の CPU）に任せる */
BossAI.prototype.input = function(s){
  const b = this.b, p = s.p[b], o = s.p[1 - b];
  if (this.plan) {
    const q = this.plan, k = this.k;
    // 見込みとずれたらやめる（1コマ前の相手の位置・状態を比べる）
    if (k > 0) { const e = q.pred[k - 1]; if (!e || Math.abs(e[0] - o.x) > FP || Math.abs(e[1] - o.y) > FP || e[2] !== o.st) { this.plan = null; return null; } }
    if (k < q.inputs.length) { this.k++; return q.inputs[k]; }
    this.plan = null;
  }
  if (this.cool > 0) { this.cool--; return null; }
  // 弱斬りの一段目が当たった → 連撃を組む
  if (p.st === 'atk' && p.mv === 'jab1' && p.hitDone && STUNNED[o.st] && s.frame !== this.lastJab) {
    this.lastJab = s.frame;
    const q = planAfterJab(s, b);
    if (q && q.inputs.length) { this.plan = q; this.k = 1; return q.inputs[0]; }
    this.cool = 20; return null;
  }
  // 中央で空中の相手が近い → 狩る（6コマに一度だけ読む）
  if (!o.ground && p.ground && (p.st === 'idle' || p.st === 'walk') && !nearWall(s, b) && Math.abs(o.x - p.x) / FP < 170 && s.frame % 6 === 0) {
    const q = planAntiAir(s, b);
    if (q) { this.plan = q; this.k = 1; return q.inputs[0]; }
  }
  // 先端の間合いで地上の相手に弱斬りを置く（当たる見込みのときだけ）
  if (o.ground && p.ground && (p.st === 'idle' || p.st === 'walk') && s.frame % 4 === 0) {
    const dist = Math.abs(o.x - p.x) / FP;
    if (dist > 60 && dist < 100) {
      const r = run(s, b, (k) => k === 0 ? I({ A: 1 }) : I(), 12, (q, hits) => hits.some(h => h.mv === 'jab1'));
      if (r.ok) return I({ A: 1 });
    }
  }
  return null;
};

const API = { OPT, BossAI, planAfterJab, planAntiAir, run, clone, EDGE, JUGGLE_TOP };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.IssenBossAI = API;
})(typeof window !== 'undefined' ? window : globalThis);
