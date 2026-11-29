/* =====================================================================
   一閃（新・一閃） イベント「八咫降臨」絶のボス「八咫」の動き（2026-11-29 作り直し）
   ユーザーが命令を一つずつ足していく。いま入っている命令:
   ① 自分は画面端に行かないようにし、相手を端に追い込むように立ち回る
   ② 相手の攻撃には、人間らしい反応の速さ（0.2〜0.37秒）でガードか回避。
      飛び道具はほとんどガード。八咫の「八咫烏」（ガードできない）は回避する
   ③ ガード・回避の後、相手の硬直に合わせて反撃。相手が動けるようになる前に当たる技だけを選び、
      その中で一番ダメージ（連撃の合計）が大きいもの。歩く・走ってから出して間に合うものも比べる
   計算（sim.js）には触れず、毎コマの入力だけを作る。
   ===================================================================== */
(function(root){
'use strict';
const A = root.IssenAction || (typeof require === 'function' ? require('./sim.js') : null);
const FP = A.FP, MV = A.MV;
const I = o => Object.assign({}, A.NOIN, o || {});
const sgn = v => v > 0 ? 1 : v < 0 ? -1 : 0;
const CENTER = (A.WALL_L + A.WALL_R) / 2;

/* 数値（ここを変えると性格が変わる） */
const T = {
  edge: 300,        // ① 壁からこの距離（px）より内側を「端」とみなし、自分は入らない
  keep: 150,        // ① 相手との間合い（px）。これより遠ければ詰め、近すぎれば少し下がる
  keepBand: 30,
  react: [13, 22],  // ② 相手の技が出てから反応するまでのコマ（60コマ = 1秒。13〜22 = 0.22〜0.37秒）
  dodge: 0.3,       // ② 攻撃に回避で応える割合（残りはガード）
  shotGuard: 0.9,   // ② 飛び道具をガードする割合（残りは回避）
  reach: 230,       // ② この距離（px）より近い技にだけ応える（踏み込む技・居合は reachLunge）
  reachLunge: 420,
  moveF: [0, 5, 10, 16, 24], // ③ 反撃の前に歩く／走るコマ数の候補
  lookF: 150,       // ③ 反撃を先読みする長さ（コマ）
  comboGap: 30,     // ③ 最後に当ててからこのコマ数当たらなければ連撃は終わり
  planEvery: 3,     // ③ 反撃が見つからないとき、何コマごとに探し直すか（重さ対策）
  planMs: 8,        // ③ 1回の探しに使う時間の上限（ミリ秒）。近い筋から順に試す
  crowDodgeF: 8     // ② 八咫烏が体に触れるまであと何コマで、烏に向かって前へ転がるか（前方回避の無敵 4〜15コマで烏をくぐる）
};

function ZetsuAI(b, rnd){
  this.b = b; this.rnd = rnd || Math.random;
  this.reset();
}
ZetsuAI.prototype.reset = function(){
  this.seenAtk = null;     // 気づいた相手の技（始まったコマ + 技名）
  this.react = null;       // { at: 反応するコマ, kind: 'guard'|'dodge', until: 守り続けるコマ }
  this.hold = 0;           // ガードを続ける残りコマ
  this.dodgeStep = 0;      // 回避の入力の段（1: 守を押す → 2: 向きを入れる）
  this.dodgeDir = 0;
  this.seenPj = new Set();
  this.crow = null;        // 気づいた八咫烏 { at: 気づけるコマ, q: 烏 }
  this.seenCrowMv = null;
  this.escape = 0;         // 端から抜ける跳びの残りコマ
  this.armed = 0;          // ③ ガード・回避した後、反撃を探す残りコマ
  this.route = null;       // ③ 実行中の反撃 { seq: 毎コマの入力, k: 何コマ目, name }
  this.lastPunish = null;  // ③ 直近に選んだ反撃（試し・表示用）
};
const rint = (r, a, b) => a + Math.floor(r() * (b - a + 1));

ZetsuAI.prototype.input = function(s){
  const b = this.b, p = s.p[b], o = s.p[1 - b], r = this.rnd;
  const dx = (o.x - p.x) / FP, dist = Math.abs(dx), toward = sgn(dx) || p.face;
  const free = ['idle', 'walk', 'crouch', 'dash', 'guard', 'unguard', 'land'].includes(p.st);
  const myWall = toward > 0 ? (p.x - A.WALL_L) / FP : (A.WALL_R - p.x) / FP; // 背中側の壁までの距離

  /* ---------- ② 相手の攻撃に気づく ---------- */
  if (o.st === 'atk' && MV[o.mv] && !MV[o.mv].noBox) {
    const id = (s.frame - o.mvf) + ':' + o.mv;
    if (this.seenAtk !== id) {
      this.seenAtk = id;
      const m = MV[o.mv], far = m.lunge || m.iai ? T.reachLunge : T.reach;
      if (dist < far) this.react = { at: s.frame - o.mvf + rint(r, T.react[0], T.react[1]), kind: r() < T.dodge ? 'dodge' : 'guard', mv: o.mv, start: s.frame - o.mvf };
    }
  }
  // 八咫烏の構え（烏が出るまで25コマ）も目で見て気づく
  if (o.st === 'atk' && o.mv === 'yatagarasu') {
    const id = 'c' + (s.frame - o.mvf);
    if (this.seenCrowMv !== id) { this.seenCrowMv = id; this.crow = { at: s.frame - o.mvf + rint(r, T.react[0], T.react[1]), q: null }; }
  }
  // 飛び道具: 八咫烏は回避、ほかはほとんどガード
  for (const q of s.pj) {
    if (q.o === b) continue;
    const key = q.gid != null ? 'g' + q.gid : q;
    if (this.seenPj.has(key)) continue;
    this.seenPj.add(key);
    const at = s.frame + rint(r, T.react[0], T.react[1]);
    if (q.crow) { if (!this.crow) this.crow = { at, q }; else this.crow.q = q; }
    else if (!this.react || this.react.at > at) this.react = { at, kind: r() < T.shotGuard ? 'guard' : 'dodge', pj: q, start: s.frame };
  }
  if (this.seenPj.size > 200) this.seenPj.clear();

  // 八咫烏: 気づいた後、届く直前に烏へ向かって前へ転がる（空中なら空中回避）
  if (this.crow && s.frame >= this.crow.at) {
    const q = s.pj.find(x => x === this.crow.q || (x.crow && x.o !== b));
    const winding = o.st === 'atk' && o.mv === 'yatagarasu' && o.mvf < MV.yatagarasu.s;
    if (!q && winding) { // まだ構えの途中: 烏が出る所と時を見込む（近いと出た瞬間に触れるので、先に転がる）
      const cx = o.x + o.face * 50 * FP, gap = Math.abs(cx - p.x) / FP - (A.CROW.w / 2 + 22), close = (A.CROW.speed * o.face - p.vx) * sgn(p.x - cx) / FP;
      const f = (MV.yatagarasu.s - o.mvf) + (gap <= 0 ? 0 : close > 0 ? gap / close : 99);
      if (sgn(p.x - cx) === o.face && f <= T.crowDodgeF && (free || !p.ground)) { this.crow = null; this.armed = 90; return p.ground ? this.dodgeNow(p, 'fwd', toward) : I({ G: 1 }); }
    } else if (!q) this.crow = null;
    else {
      // 烏（幅64）と体（幅44）が重なり始めるまでのコマ。重なるのは約15コマで、その場回避の無敵（15コマ）では抜けきれないので、
      // 地上では烏に向かって前へ転がってくぐる（すれ違う速さが倍になり、重なりが約6コマで終わる）。空中は空中回避（無敵26コマ）
      const gap = Math.abs(q.x - p.x) / FP - (A.CROW.w / 2 + 22), close = (q.vx - p.vx) * sgn(p.x - q.x) / FP, f = close > 0 ? gap / close : 99, coming = sgn(p.x - q.x) === sgn(q.vx);
      if (!coming) this.crow = null;
      else if (f <= T.crowDodgeF && (free || !p.ground)) { this.crow = null; this.armed = 90; return p.ground ? this.dodgeNow(p, 'fwd', sgn(q.x - p.x)) : I({ G: 1 }); }
    }
  }

  /* ---------- ② 反応の時が来たら、守るか避ける ---------- */
  if (this.react && s.frame >= this.react.at) {
    const R = this.react; this.react = null;
    const still = R.pj ? s.pj.includes(R.pj) : (o.st === 'atk' && o.mv === R.mv && s.frame - o.mvf === R.start && o.mvf < MV[o.mv].s + MV[o.mv].a);
    if (still && free) {
      if (R.kind === 'guard' || !p.ground) {
        const m = R.pj ? null : MV[o.mv];
        this.hold = R.pj ? 24 : Math.max(6, m.s + m.a - o.mvf + 4);
        if (!R.pj) this.armed = 90;
        if (!p.ground) return I({ G: 1 }); // 空中は空中回避
      } else {
        // 後ろへ転がる。背中が端に近ければ、その場回避（端へは行かない）
        this.armed = 90;
        return this.dodgeNow(p, myWall < T.edge + 120 ? 'spot' : 'back', toward);
      }
    }
  }
  if (this.dodgeStep) return this.dodgeNext(p);

  /* ---------- ③ ガード・回避の後、硬直に反撃 ---------- */
  if (this.route) {
    const R = this.route;
    if (R.k < R.seq.length && !['hit', 'tumble', 'down', 'stun'].includes(p.st)) return I(R.seq[R.k++]);
    this.route = null;
  }
  if (this.armed > 0) {
    this.armed--;
    if (p.ground && !oFree(o) && this.armed % T.planEvery === 0 && ['guard', 'bstun', 'unguard', 'roll', 'idle', 'walk', 'crouch', 'land'].includes(p.st)) {
      const best = this.plan(s);
      if (best) { this.armed = 0; this.hold = 0; this.lastPunish = best; this.route = { seq: best.seq, k: 1, name: best.name }; return I(best.seq[0]); }
    }
  }
  if (this.hold > 0) {
    this.hold--;
    // 守っている間に、相手の技がもう終わっていれば早めに離す
    if (o.st !== 'atk' && !s.pj.some(q => q.o !== b) && this.hold > 4) this.hold = 4;
    return I({ G: 1 });
  }

  /* ---------- ① 立ち回り: 端に行かず、相手を端へ ---------- */
  if (this.escape > 0) { // 端から抜ける: 相手の上を跳び越える
    this.escape--;
    const k = 40 - this.escape, o2 = dirOf(toward);
    if (k <= 2) o2.J = 1; else if (k >= 12 && k <= 14 && p.jumps > 0) o2.J = 1;
    if (p.ground && k > 6) this.escape = 0;
    return I(o2);
  }
  if (!p.ground) return I(dirOf(sgn(CENTER - p.x))); // 空中は中央寄りへ流れる
  if (!free) return I();
  if (myWall < T.edge && dist < 260) { this.escape = 40; return I({ J: 1 }); } // 背中が端: 跳び越えて入れ替わる
  const want = T.keep;
  if (dist > want + T.keepBand) return I(dirOf(toward));                 // 詰める（相手は下がるしかない）
  if (dist < want - T.keepBand && myWall > T.edge + 60) return I(dirOf(-toward)); // 近すぎ: 少し下がる（端へは下がらない）
  return I();
};
function dirOf(d){ return d > 0 ? { R: 1 } : d < 0 ? { L: 1 } : {}; }
/* ③ 相手が動ける（守れる・避けられる）状態か */
const OFREE = ['idle', 'walk', 'crouch', 'dash', 'guard', 'unguard', 'jsq', 'air'];
function oFree(o){ return OFREE.includes(o.st); }
function cloneSim(s){ const n = new A.Sim(s.opts); Object.assign(n, structuredClone(Object.assign({}, s))); return n; }
/* ③ 反撃の候補: 技（d = 相手の向き 1/-1）。連撃のつなぎは次の命令で足す */
const STARTERS = [
  { n: '弱斬り三段', f: d => { const a = []; for (let k = 0; k < 26; k++) a.push(k % 2 ? {} : { A: 1 }); return a; } },
  { n: '横斬り', f: d => [{ C: d > 0 ? 'r' : 'l' }] },
  { n: '上斬り', f: d => [{ C: 'u' }] },
  { n: '下斬り', f: d => [{ C: 'd' }] },
  { n: '組み打ち', f: d => [{ G: 1, A: 1 }] },
  { n: '横の技', f: d => [{ K: d > 0 ? 'r' : 'l' }] },
  { n: '上の技', f: d => [{ K: 'u' }] },
  { n: '下の技', f: d => [{ K: 'd' }] }
];
const DASHSTART = [{ n: 'ダッシュ斬り', dash: 1, f: d => [{ C: d > 0 ? 'r' : 'l' }] }];
/* 反撃の筋を全部写しの盤面で試し、相手が動けるようになる前に当たって、合計ダメージが一番大きいものを返す */
ZetsuAI.prototype.plan = function(s){
  const b = this.b, p = s.p[b], o = s.p[1 - b], d = sgn(o.x - p.x) || p.face;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), t0 = now();
  // 歩く／走るの途中の盤面を一度だけ計算して写しておき、そこから技ごとに試す（重さ対策）
  const pres = [{ name: '', seq: [], snap: s, k0: 0 }];
  for (const mode of ['walk', 'run']) {
    const w = cloneSim(s); let k = 0;
    for (const mf of T.moveF) {
      if (!mf) continue;
      let late = false;
      for (; k < mf; k++) {
        w.step(stepIns(b, I(Object.assign(mode === 'run' && k === 0 ? { F: 1 } : {}, dirOf(d))))); w.ev = [];
        if (oFree(w.p[1 - b]) && !w.lock) { late = true; break; }
      }
      if (late) break;
      const seq = []; for (let j = 0; j < mf; j++) seq.push(Object.assign(mode === 'run' && j === 0 ? { F: 1 } : {}, dirOf(d)));
      pres.push({ name: (mode === 'run' ? '走って' : '歩いて') + mf + 'コマ→', seq, snap: cloneSim(w), k0: mf, run: mode === 'run' });
    }
  }
  // 技ごとに、近い（動かない）方から試す。当たればその技はそこまで、間に合わなければその先もやめる
  let best = null;
  for (const st of STARTERS.concat(DASHSTART)) {
    for (const mode of ['walk', 'run']) {
      for (const pr of pres) {
        if (st.dash && !pr.run) continue;
        if (pr.k0 && (mode === 'run') !== !!pr.run) continue;
        if (!pr.k0 && mode === 'run') continue;
        if (now() - t0 > T.planMs) return best;
        const tail = st.f(d).map((x, i) => i === 0 && pr.run ? Object.assign({}, dirOf(d), x) : x);
        const r = tryRoute(pr.snap, b, tail, pr.k0);
        if (r === 'late') break;
        if (r === 'whiff') continue;
        if (!best || r.dmg > best.dmg || (r.dmg === best.dmg && r.at < best.at)) best = Object.assign({ name: pr.name + st.n, seq: pr.seq.concat(tail) }, r);
        break;
      }
    }
  }
  return best;
};
const stepIns = (b, ib) => b === 1 ? [I(), ib] : [ib, I()];
function tryRoute(s0, b, seq, k0){
  const s = cloneSim(s0), ob = 1 - b; let dmg = 0, at = -1, last = -1;
  for (let k = 0; k < T.lookF; k++) {
    s.step(stepIns(b, I(seq[k] || {})));
    for (const e of s.ev) {
      if (e.by !== b) continue;
      if (e.t === 'block') return 'late';    // 守られた
      if (e.t === 'hit') { if (at < 0) at = k0 + k; last = k; dmg += e.dmg | 0; }
    }
    s.ev = [];
    const o = s.p[ob];
    if (at < 0 && oFree(o) && !s.lock) return 'late'; // 当たる前に相手が動けるようになった（間に合わない）
    if (at < 0 && k >= seq.length && ['idle', 'walk', 'crouch', 'land'].includes(s.p[b].st)) return 'whiff'; // 空振りで終わった
    if (at >= 0 && ((oFree(o) && !s.lock) || k - last > T.comboGap)) break; // 連撃が終わった
    if (s.over) break;
  }
  return at < 0 ? 'whiff' : { dmg, at };
}

/* 回避は二コマに分けて入れる（守を押して構え → 向きを入れると転がる／下でその場回避） */
ZetsuAI.prototype.dodgeNow = function(p, kind, toward){
  this.dodgeStep = 1; this.dodgeKind = kind; this.dodgeDir = kind === 'back' ? -toward : toward; // 'fwd' は toward の向きへ
  return I({ G: 1 });
};
ZetsuAI.prototype.dodgeNext = function(p){
  const k = this.dodgeKind; this.dodgeStep = 0;
  if (k === 'spot') return I({ G: 1, D: 1 });
  return I(Object.assign({ G: 1 }, dirOf(this.dodgeDir)));
};

const API = { ZetsuAI, T };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.IssenBossAI = API;
})(typeof window !== 'undefined' ? window : globalThis);
