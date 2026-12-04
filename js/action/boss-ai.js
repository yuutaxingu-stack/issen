/* =====================================================================
   一閃（新・一閃） イベント「八咫降臨」絶のボス「八咫」の動き（2026-11-29 作り直し）
   ユーザーが命令を一つずつ足していく。いま入っている命令:
   ① 自分は画面端に行かないようにし、相手を端に追い込むように立ち回る
   ② 相手の攻撃には、人間らしい反応の速さ（0.2〜0.37秒）でガードか回避。
      飛び道具はほとんどガード。八咫の「八咫烏」（ガードできない）は回避する
   ③ ガード・回避の後、相手の硬直に合わせて反撃。相手が動けるようになる前に当たる技だけを選び、
      その中で一番ダメージ（連撃の合計）が大きいもの。走ってから出して間に合うものも比べる
   ④ 移動は常にダッシュ。同じ場面で同じ技を打たれたら覚えて、次から読んですぐガード。
      保つ間合いはときどきランダムに変える。攻撃が当たる距離なら一番ダメージの大きい技を当てる
   ⑤ 弱斬り一段目が地上の相手に当たったら: 弱斬り三段 → 少し遅らせて羽跳で追う。
      追い越したら二度目の向きで元の側へ戻る（5連撃）。追い越さなければ弱斬り三段 → 最速の羽跳 → 戻る（9連撃）。
      遅らせるコマ・跳ぶ向きは、当たった瞬間の盤面を写して総当たりで探す（数コマに分けて計算）
   ⑥ 連撃以外の立ち回りで上の技（羽跳）を使うときは、なるべく先端（跳び終わり近く）で当てる。
      ガードされて反撃された・出だしを潰されたら、撃つ回数を減らす（haneRate）
   ⑦ 自分の弱斬りをガードされたら二段目で止め、確定反撃を受けない。
      ただし三段目で相手のガード耐久を削り切れるなら三段目まで撃つ
   ⑧ 棒立ちしない: 相手が攻めてこなければ、攻める・攻めると見せて誘う（詰めてガード）・横＋技を溜める（食甚の溜め／復円）
   ⑨ 相手の羽跳は通常の斬りで潰さない。ガードして反撃するか、食らう
   ⑩ 飛び道具（飛ぶ斬撃・八咫烏）は7〜8割よける。近いほどよけにくい。飛ぶ斬撃はガードでよける（八咫烏はガードできないので回避）。
      飛び道具を何度も撃たれたら、前へ転がってくぐり、攻めに転じる
   ⑪ 台（足場）の上にはなるべくいない: 乗ったらすぐ下へ抜けて降りる。空中で台に降りそうなら台の外へ流れる
   ⑫ 立ち回りで自分から攻める技は、ダッシュ斬り・弱斬り・羽跳・空中斬（空中N）の4つを同じくらいの回数ずつ。
      次に撃つ技を先に決め（撃った回数 ÷ 選びやすさ が一番小さいもの）、その技が当たる間合いへ寄せてから撃つ。
      ガードされた技・ガードの後に反撃された技・出だしを潰された技は選びやすさ（rate）を下げ、あまり選ばない。当たれば少し戻す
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
  keep: [90, 280],  // ①④ 相手との間合い（px）。この幅からランダムに選び、keepF コマごとに選び直す
  keepF: [50, 150],
  keepBand: 30,
  readN: 2,         // ④ 同じ場面で同じ技をこの回数打たれたら読む
  readP: 0.6,       //    その場面での割合がこれ以上なら
  readReact: [2, 4],//    読んだ技が来たら、このコマ数でガード（読みなので速い）
  preGuard: 20,     //    読んだ場面に入ったら、先にこのコマ数ガードして待つ
  preCool: 50,      //    先にガードしたあと、次に先ガードするまでのコマ
  bucket: 40,       //    場面の距離の区切り（px）
  poke: true,       // ④⑫ 当たる距離なら攻撃する（試しで切れるように）
  pokeEvery: 4,     // ④ 攻撃が当たる距離か、何コマごとに確かめるか（重さ対策）
  pokeMs: 5,
  comboMs: 4,       // ⑤ 連撃の筋を探すのに一コマで使う時間（ミリ秒）
  react: [13, 22],  // ② 相手の技が出てから反応するまでのコマ（60コマ = 1秒。13〜22 = 0.22〜0.37秒）
  dodge: 0.3,       // ② 攻撃に回避で応える割合（残りはガード）
  shotGuard: 0.9,   // ② 飛び道具をガードする割合（残りは回避）
  reach: 230,       // ② この距離（px）より近い技にだけ応える（踏み込む技・居合は reachLunge）
  reachLunge: 420,
  moveF: [0, 5, 10, 16, 24], // ③ 反撃の前に走るコマ数の候補（④ 移動は常にダッシュ）
  lookF: 150,       // ③ 反撃を先読みする長さ（コマ）
  comboGap: 30,     // ③ 最後に当ててからこのコマ数当たらなければ連撃は終わり
  planEvery: 3,     // ③ 反撃が見つからないとき、何コマごとに探し直すか（重さ対策）
  planMs: 8,        // ③ 1回の探しに使う時間の上限（ミリ秒）。近い筋から順に試す
  hane: true,       // ⑥ 立ち回りで羽跳を使う（試しで切れるように）
  haneMs: 4,
  haneDist: [160, 460], // ⑥ この距離（px）のときだけ確かめる
  tipK: 7,          // ⑥ 一度目の跳び（0〜8コマ目）のこのコマ以降で当たれば「先端」（ガードされても守った側の有利が+6F以下）
  haneLoose: 0.12,  // ⑥ 先端でなくても撃つ割合（必ずではない）
  idleF: [30, 60],  // ⑧ 相手が攻めてこないままこのコマ数たったら動く
  idleMix: [0.4, 0.3, 0.3], // ⑧ 攻める・誘う・溜める の割合（溜められないときは攻めるか誘う）
  rushF: 90,        // ⑧ 攻める: このコマ数のあいだ間合いを詰めて当てにいく
  feintF: [8, 14],  // ⑧ 誘う: このコマ数ダッシュで詰めて、すぐガードして待つ
  feintG: 24,
  chargeNear: 230,  // ⑧ 溜めている間に相手がこの距離（px）まで来たら、溜めをやめる
  avoid: [0.4, 0.8], avoidD: [150, 550], // ⑩ 飛び道具をよける割合（近い 150px 以下で 0.4 〜 遠い 550px 以上で 0.8）
  spamN: 3, spamF: 360, // ⑩ この数のコマ（6秒）の間にこの回数撃たれたら「多い」→ 前へ転がって攻める
  counterF: 150,    // ⑩ 転がった後、このコマ数のあいだ詰めて攻める
  shotDodgeF: 6,    // ⑩ 飛ぶ斬撃が体に触れるまであと何コマで前へ転がるか
  kinds: ['dash', 'jab', 'hane', 'nair'], // ⑫ 立ち回りで自分から攻める技（ダッシュ斬り・弱斬り・羽跳・空中斬）
  keepFor: { dash: [170, 240], jab: [70, 115], hane: [315, 345], nair: [120, 220] }, // ⑫ 次に撃つ技ごとの間合い（px）
  mixWait: 40,      // ⑫ 決めた技が撃てないまま、このコマ数たったら、ほかの技でも撃つ
  mixJit: 0.3,      // ⑫ 選ぶときの揺らぎ（同じ並びにならないように）
  mixMs: 6,         // ⑫ 一回の確かめに使う時間の上限（ミリ秒）
  blkCut: 0.75,     // ⑫ ガードされたら、その技の rate をこの倍に
  haneCut: 0.5,     // ⑥⑫ ガードされて反撃された・出だしを潰されたら rate をこの倍に（名前は羽跳のときのまま）
  haneMin: 0.15,    //    rate の下限
  haneUp: 0.1,      // ⑥⑫ 当たったら rate を少し戻す
  nairF: [3, 6, 9, 12, 15, 18, 21, 24], // ⑫ 小さく跳んでから空中斬を押すまでのコマの候補
  nairDist: 280,    // ⑫ この距離（px）より近いときだけ空中斬を確かめる
  crowDodgeF: 8     // ② 八咫烏が体に触れるまであと何コマで、烏に向かって前へ転がるか（前方回避の無敵 4〜15コマで烏をくぐる）
};

function ZetsuAI(b, rnd){
  this.b = b; this.rnd = rnd || Math.random;
  this.memo = new Map();   // ④ 場面ごとに相手が打った技の回数（ラウンドをまたいで覚える）
  this.rate = { dash: 1, jab: 1, hane: 1, nair: 1 }; // ⑥⑫ 技ごとの選びやすさ（ラウンドをまたいで覚える。haneRate = rate.hane）
  this.used = { dash: 0, jab: 0, hane: 0, nair: 0 }; // ⑫ 立ち回りで撃った回数
  this.haneLog = { stuffed: 0, punished: 0, blocked: 0, tip: 0, mid: 0 };
  this.mixLog = {}; for (const k in this.rate) this.mixLog[k] = { blocked: 0, punished: 0, stuffed: 0, hit: 0 };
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
  this.seenCrowMv = null; this.seenShotMv = null;
  this.escape = 0;         // 端から抜ける跳びの残りコマ
  this.armed = 0;          // ③ ガード・回避した後、反撃を探す残りコマ
  this.route = null;       // ③ 実行中の反撃 { seq: 毎コマの入力, k: 何コマ目, name }
  this.lastPunish = null;  // ③ 直近に選んだ反撃（試し・表示用）
  this.combo = null;       // ⑤ 弱斬りからの連撃 { snap, k: 写してから何コマ目, todo: 試す候補, best, done }
  this.comboSeen = null; this.lastCombo = null;
  this.keepNow = null; this.keepUntil = 0; // ④ 今の間合い
  this.sceneKey = null;    // ④ 相手が技を出す前の場面
  this.cool = 0;           // ④ 先ガードの休み
  this.pokeAt = 0;
  this.reads = 0;          // ④ 読んでガードした回数（試し用）
  this.blkAt = -999; this.blkKind = null; this.hitAt = -999; this.hitKind = null; this.prevSt = null; this.prevOSt = null; this.prevEarly = null;
  this.want = null; this.wantSince = 0; // ⑫ 次に撃つと決めた技
  this.jabStop = null;     // ⑦ ガードされて止めた弱斬り
  this.idleF = 0; this.idleLim = 45; this.rushUntil = 0; this.feint = null; this.charging = 0; this.backoff = 0; // ⑧
  this.shotTimes = []; this.shotDec = null; this.shotDodge = null; this.counterUntil = 0; this.shotLog = { ignore: 0, guard: 0, dodge: 0 }; // ⑩
};
/* ④ 場面: 距離の区切り・相手が地上か空中か・相手が何をしていたか */
function sceneOf(p, o){
  const d = Math.floor(Math.abs(o.x - p.x) / FP / T.bucket);
  const st = o.st === 'walk' || o.st === 'idle' ? 'stand' : o.st;
  return d + ':' + (o.ground ? 'g' : 'a') + ':' + st;
}
ZetsuAI.prototype.predict = function(key){
  const m = this.memo.get(key); if (!m) return null;
  let n = 0, top = null; for (const [mv, c] of m) { n += c; if (!top || c > top[1]) top = [mv, c]; }
  return top && top[1] >= T.readN && top[1] / n >= T.readP ? top[0] : null;
};
const rint = (r, a, b) => a + Math.floor(r() * (b - a + 1));

ZetsuAI.prototype.input = function(s){
  this.watchHane(s);
  return this.jabGuard(s, this.think(s));
};
const HURT = ['hit', 'tumble', 'stun'];
Object.defineProperty(ZetsuAI.prototype, 'haneRate', { get(){ return this.rate.hane; }, set(v){ this.rate.hane = v; } });
/* ⑫ 自分から攻める技の種類 */
const KIND = { dashatk: 'dash', jab1: 'jab', jab2: 'jab', jab3: 'jab', hane: 'hane', haneX: 'hane', nair: 'nair' };
/* ⑥⑫ 技の結果を見る: ガードされた・ガードの後に斬られた（反撃）・構えの間に斬られた（潰された）なら、その技の rate を下げる。当たれば少し戻す */
ZetsuAI.prototype.watchHane = function(s){
  const p = s.p[this.b], o = s.p[1 - this.b], c = p.st === 'atk' ? KIND[p.mv] : null, L = this.mixLog;
  const cut = (k, f) => { this.rate[k] = Math.max(T.haneMin, this.rate[k] * f); };
  if (c) {
    const blocked = (o.st === 'bstun' && this.prevOSt !== 'bstun') || (p.mv === 'hane' && p.haneBlk);
    if (blocked) { // 一つの技（弱斬りの段・羽跳の跳び）で何度も下げない
      if (!(this.blkKind === c && s.frame - this.blkAt <= 30)) { cut(c, T.blkCut); L[c].blocked++; if (c === 'hane') this.haneLog.blocked++; }
      this.blkAt = s.frame; this.blkKind = c;
    }
    const landed = (HURT.includes(o.st) && !HURT.includes(this.prevOSt)) || (p.mv === 'hane' && p.hitDone && !p.haneBlk && o.hold > 0);
    if (landed && !blocked && !(this.hitKind === c && s.frame - this.hitAt <= 30)) { this.rate[c] = Math.min(1, this.rate[c] + T.haneUp); L[c].hit++; this.hitAt = s.frame; this.hitKind = c; }
  }
  const hurtNow = HURT.includes(p.st), hurtPrev = HURT.includes(this.prevSt);
  if (hurtNow && !hurtPrev) {
    if (this.prevEarly) { const k = this.prevEarly; cut(k, T.haneCut); L[k].stuffed++; if (k === 'hane') this.haneLog.stuffed++; }
    else if (this.blkKind && s.frame - this.blkAt <= 45) { const k = this.blkKind; cut(k, T.haneCut); L[k].punished++; if (k === 'hane') this.haneLog.punished++; this.blkAt = -999; this.blkKind = null; }
  }
  this.prevSt = p.st; this.prevOSt = o.st; this.prevEarly = c && MV[p.mv] && p.mvf < MV[p.mv].s ? c : null;
};
/* ⑦ 弱斬りをガードされたら: 一段目なら二段目まで。二段目なら、三段目で削り切れるときだけ三段目、ほかは止める */
const JABS = { jab1: 'jab2', jab2: 'jab3' };
ZetsuAI.prototype.jabGuard = function(s, out){
  const p = s.p[this.b], o = s.p[1 - this.b];
  if (p.st !== 'atk' || !JABS[p.mv]) { this.jabStop = null; return out; }
  const id = (s.frame - p.mvf) + p.mv, guarding = ['guard', 'bstun', 'unguard'].includes(o.st);
  if (this.jabStop === id) return I(Object.assign({}, out, { A: 0, C: null, K: null }));
  if (!p.hitDone) { // まだ当たっていない: 守られそうなら、結果が出るまで次の段を押さない（押してあると守られても次の段が出る）
    if ((guarding || p.mvf >= MV[p.mv].s + MV[p.mv].a) && p.mvf >= MV[p.mv].s - 1) return I(Object.assign({}, out, { A: 0 })); // 空振りで終わった段からも次の段は出さない
    return out;
  }
  if (o.st === 'bstun') this.jabBlk = id; // ガードされた段を覚える（相手のガード硬直が段の硬直より先に解けても、守られた扱いのまま）
  else if (this.jabBlk !== id) return out; // 当たった（連撃はそのまま）
  const next = JABS[p.mv];
  const go = p.mv === 'jab1' || o.gd <= MV.jab3.gd; // 二段目までは撃つ。三段目は削り切れるときだけ
  if (!go) { this.jabStop = id; this.route = null; this.combo = null; return I(Object.assign({}, out, { A: 0, C: null, K: null })); }
  if (next === 'jab3') this.lastJabBreak = s.frame;
  return I(Object.assign({}, out, { A: 1, C: null, K: null, L: 0, R: 0, U: 0, D: 0 })); // 次の段へ（向きなしの斬だけが次の段になる）
};
ZetsuAI.prototype.think = function(s){
  const b = this.b, p = s.p[b], o = s.p[1 - b], r = this.rnd;
  const dx = (o.x - p.x) / FP, dist = Math.abs(dx), toward = sgn(dx) || p.face;
  const free = ['idle', 'walk', 'crouch', 'dash', 'guard', 'unguard', 'land'].includes(p.st);
  const myWall = toward > 0 ? (p.x - A.WALL_L) / FP : (A.WALL_R - p.x) / FP; // 背中側の壁までの距離

  /* ---------- ② 相手の攻撃に気づく ---------- */
  if (o.st === 'atk' && MV[o.mv] && !MV[o.mv].noBox) {
    const id = (s.frame - o.mvf) + ':' + o.mv;
    if (this.seenAtk !== id) {
      this.seenAtk = id;
      const m = MV[o.mv], hane = !!m.hane, far = m.lunge || m.iai ? T.reachLunge : hane ? 2 * T.reachLunge : T.reach;
      // ④ この場面でこの技が来ると読めていたら、すぐガード。読めていなくても覚える
      const key = this.sceneKey, read = key && this.predict(key) === o.mv;
      if (key) { const mm = this.memo.get(key) || new Map(); mm.set(o.mv, (mm.get(o.mv) || 0) + 1); this.memo.set(key, mm); }
      if (read && dist < far) { this.reads++; this.react = { at: s.frame - o.mvf + rint(r, T.readReact[0], T.readReact[1]), kind: 'guard', mv: o.mv, start: s.frame - o.mvf, read: true }; }
      else if (dist < far) this.react = { at: s.frame - o.mvf + rint(r, T.react[0], T.react[1]), kind: !hane && r() < T.dodge ? 'dodge' : 'guard', mv: o.mv, start: s.frame - o.mvf }; // ⑨ 羽跳はガード（間に合わなければ食らう）
    }
  }
  // 飛び道具の構え（飛ぶ斬撃・花嵐）も目で見て気づく。ダッシュで詰めていると、出てからでは間に合わない
  if (o.st === 'atk' && MV[o.mv] && MV[o.mv].shot && MV[o.mv].shot !== 'crow') {
    const id = 's' + (s.frame - o.mvf) + o.mv;
    if (this.seenShotMv !== id) { this.seenShotMv = id; const at = s.frame - o.mvf + rint(r, T.react[0], T.react[1]);
      const D = this.shotDecide(s, dist, false);
      if (D.how === 'guard' && (!this.react || this.react.at > at)) this.react = { at, kind: 'guard', shotMv: o.mv, start: s.frame - o.mvf };
      if (D.how === 'dodge') this.shotDodge = { at, until: s.frame + 90 }; }
  }
  if (o.st !== 'atk') this.sceneKey = sceneOf(p, o); // 技を出す直前の場面を覚えておく
  // 八咫烏の構え（烏が出るまで25コマ）も目で見て気づく
  if (o.st === 'atk' && o.mv === 'yatagarasu') {
    const id = 'c' + (s.frame - o.mvf);
    if (this.seenCrowMv !== id) { this.seenCrowMv = id; const D = this.shotDecide(s, dist, true);
      this.crow = D.how === 'dodge' ? { at: s.frame - o.mvf + rint(r, T.react[0], T.react[1]), q: null, spam: D.spam } : null; }
  }
  // 飛び道具: 八咫烏は回避、ほかはほとんどガード
  for (const q of s.pj) {
    if (q.o === b) continue;
    const key = q.gid != null ? 'g' + q.gid : q;
    if (this.seenPj.has(key)) continue;
    this.seenPj.add(key);
    if (this.shotDec && s.frame - this.shotDec.f < 90 && !!q.crow === this.shotDec.crow) continue; // ⑩ 構えを見て決めた通りにする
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
      if (sgn(p.x - cx) === o.face && f <= T.crowDodgeF && (free || !p.ground)) { if (this.crow.spam) this.counterUntil = s.frame + T.counterF; this.crow = null; this.armed = 90; return p.ground ? this.dodgeNow(p, 'fwd', toward) : I({ G: 1 }); }
    } else if (!q) this.crow = null;
    else {
      // 烏（幅64）と体（幅44）が重なり始めるまでのコマ。重なるのは約15コマで、その場回避の無敵（15コマ）では抜けきれないので、
      // 地上では烏に向かって前へ転がってくぐる（すれ違う速さが倍になり、重なりが約6コマで終わる）。空中は空中回避（無敵26コマ）
      const gap = Math.abs(q.x - p.x) / FP - (A.CROW.w / 2 + 22), close = (q.vx - p.vx) * sgn(p.x - q.x) / FP, f = close > 0 ? gap / close : 99, coming = sgn(p.x - q.x) === sgn(q.vx);
      if (!coming) this.crow = null;
      else if (f <= T.crowDodgeF && (free || !p.ground)) { if (this.crow.spam) this.counterUntil = s.frame + T.counterF; this.crow = null; this.armed = 90; return p.ground ? this.dodgeNow(p, 'fwd', sgn(q.x - p.x)) : I({ G: 1 }); }
    }
  }

  // ⑩ 飛ぶ斬撃を何度も撃たれた: 届く直前に前へ転がってくぐり、攻めに転じる
  if (this.shotDodge) {
    const q = s.pj.find(x => x.o !== b && !x.crow);
    if (s.frame > this.shotDodge.until) this.shotDodge = null;
    else if (q && s.frame >= this.shotDodge.at) {
      const gap = Math.abs(q.x - p.x) / FP - (A.SHOT.w / 2 + 22), close = (q.vx - p.vx) * sgn(p.x - q.x) / FP, f = gap <= 0 ? 0 : close > 0 ? gap / close : 99;
      if (sgn(p.x - q.x) !== sgn(q.vx)) this.shotDodge = null;
      else if (f <= T.shotDodgeF && (free || !p.ground)) { this.shotDodge = null; this.counterUntil = s.frame + T.counterF; this.armed = 90; return p.ground ? this.dodgeNow(p, 'fwd', sgn(q.x - p.x)) : I({ G: 1 }); }
    }
  }

  /* ---------- ② 反応の時が来たら、守るか避ける ---------- */
  if (this.react && s.frame >= this.react.at) {
    const R = this.react; this.react = null;
    const still = R.shotMv ? ((o.st === 'atk' && o.mv === R.shotMv) || s.pj.some(q => q.o !== b && !q.crow)) : R.pj ? s.pj.includes(R.pj) : (o.st === 'atk' && o.mv === R.mv && s.frame - o.mvf === R.start && o.mvf < MV[o.mv].s + MV[o.mv].a);
    if (still && free) {
      if (R.kind === 'guard' || !p.ground) {
        const m = R.pj || R.shotMv ? null : MV[o.mv];
        this.hold = R.shotMv ? 34 : R.pj ? 24 : Math.max(6, m.s + m.a - o.mvf + 4);
        if (!R.pj && !R.shotMv) this.armed = 90;
        if (!p.ground) return I({ G: 1 }); // 空中は空中回避
      } else {
        // 後ろへ転がる。背中が端に近ければ、その場回避（端へは行かない）
        this.armed = 90;
        return this.dodgeNow(p, myWall < T.edge + 120 ? 'spot' : 'back', toward);
      }
    }
  }
  if (this.dodgeStep) return this.dodgeNext(p);

  /* ---------- ⑤ 弱斬り一段目が地上の相手に当たったら、羽跳の連撃 ---------- */
  if (p.st === 'atk' && p.mv === 'jab1' && p.hitDone && o.ground && (o.st === 'hit' || o.st === 'tumble')) {
    const id = s.frame - p.mvf;
    if (this.comboSeen !== id) { this.comboSeen = id; this.route = null; this.combo = startCombo(s, b); }
  }
  if (this.combo && ['hit', 'tumble', 'down', 'stun', 'bstun'].includes(p.st)) this.combo = null; // 攻撃を受けたら連撃はやめる
  if (this.combo) {
    const out = this.comboStep(s, p);
    if (out) return out;
  }

  /* ---------- ③ ガード・回避の後、硬直に反撃 ---------- */
  if (this.route) {
    const R = this.route;
    if (R.k < R.seq.length && !['hit', 'tumble', 'down', 'stun'].includes(p.st)) return I(R.seq[R.k++]);
    this.route = null;
  }
  if (this.armed > 0) {
    this.armed--;
    if (p.ground && !oFree(o) && !oHane(o) && this.armed % T.planEvery === 0 && ['guard', 'bstun', 'unguard', 'roll', 'idle', 'walk', 'crouch', 'land'].includes(p.st)) {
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

  /* ---------- ④ 読み: 前に同じ技を打たれた場面に入ったら、先にガードして待つ ---------- */
  if (this.cool > 0) this.cool--;
  if (p.ground && free && o.st !== 'atk' && !this.cool && this.sceneKey && this.predict(this.sceneKey)) {
    const m = MV[this.predict(this.sceneKey)], far = m && (m.lunge || m.iai) ? T.reachLunge : T.reach;
    if (dist < far) { this.cool = T.preCool; this.hold = T.preGuard; this.armed = T.preGuard + 40; this.reads++; return I({ G: 1 }); }
  }

  /* ---------- ⑪ 台の上にいたら下へ抜ける ---------- */
  if (p.ground && p.plat >= 0 && free) {
    if (['idle', 'walk', 'crouch'].includes(p.st)) { this.platDrops = (this.platDrops || 0) + 1; return I({ D: 1, J: 1 }); }
    return I(); // ダッシュやガードを解いて、立ってから抜ける
  }

  if (oHane(o)) return I(); // ⑨ 相手の羽跳を通常の斬りで潰しにいかない（ガードが間に合わなければ食らう）

  if (this.charging || this.backoff) { const o8 = this.notIdle(s, p, o, dist, toward); if (o8) return o8; } // ⑧ 溜めの途中（技を出している間も押し続ける）・溜める前に下がる途中

  /* ---------- ⑫ 立ち回りの攻撃: 決めた技（ダッシュ斬り・弱斬り・羽跳・空中斬）が当たるなら撃つ ---------- */
  if (T.poke && p.ground && free && p.st !== 'guard' && dist < 470 && s.frame >= this.pokeAt) {
    this.pokeAt = s.frame + T.pokeEvery;
    const best = this.mixPick(s);
    if (best) {
      this.used[best.kind]++; this.want = null;
      if (best.kind === 'hane') { this.lastHane = best; if (best.tip) this.haneLog.tip++; else this.haneLog.mid++; }
      else this.lastPoke = best;
      this.route = { seq: best.seq, k: 1, name: best.name }; return I(best.seq[0]);
    }
  }

  /* ---------- ① 立ち回り: 端に行かず、相手を端へ ---------- */
  if (this.escape > 0) { // 端から抜ける: 相手の上を跳び越える
    this.escape--;
    const k = 40 - this.escape, o2 = dirOf(toward);
    if (k <= 2) o2.J = 1; else if (k >= 12 && k <= 14 && p.jumps > 0) o2.J = 1;
    if (p.ground && k > 6) this.escape = 0;
    return I(o2);
  }
  if (!p.ground) return I(dirOf(this.airDrift(p))); // 空中は中央寄りへ流れる。台に降りそうなら台の外へ（⑪）
  if (!free) return I();
  if (myWall < T.edge && dist < 260) { this.escape = 40; return I({ J: 1 }); } // 背中が端: 跳び越えて入れ替わる
  /* ---------- ⑧ 棒立ちしない ---------- */
  const out8 = this.notIdle(s, p, o, dist, toward);
  if (out8) return out8;
  const wk = T.poke && this.pickWant(s), kr = wk && T.keepFor[wk] ? T.keepFor[wk] : T.keep; // ⑫ 次に撃つ技の間合いへ寄せる
  if (this.keepNow == null || s.frame >= this.keepUntil || (wk && (this.keepNow < kr[0] || this.keepNow > kr[1]))) { this.keepNow = rint(r, kr[0], kr[1]); this.keepUntil = s.frame + rint(r, T.keepF[0], T.keepF[1]); } // ④ 間合いをときどき変える
  const want = s.frame < this.rushUntil || s.frame < this.counterUntil ? Math.min(110, kr[0]) : this.keepNow; // ⑧ 攻める・⑩ 攻めに転じる間は詰める（⑫ 次の技の間合いのいちばん近い所まで）
  const dash = d => p.st === 'dash' && p.face === d ? I(dirOf(d)) : I(Object.assign({ F: 1 }, dirOf(d))); // ④ 移動は常にダッシュ
  if (dist > want + T.keepBand) return dash(toward);                 // 詰める（相手は下がるしかない）
  if (dist < want - T.keepBand && myWall > T.edge + 160) return dash(-toward); // 近すぎ: 下がる（ダッシュは滑るので、端の手前で早めにやめる）
  return I();
};
/* ⑪ 空中で流れる向き: ふだんは中央へ。落ちる先に台があれば、近い方の台の端の外へ */
ZetsuAI.prototype.airDrift = function(p){
  for (const pl of A.PLATS) {
    if (p.y <= pl.y) continue; // 台より下にいる（下から抜けて上がる途中は流れを変えない）
    const m = 40 * FP;
    if (p.x >= pl.x0 - m && p.x <= pl.x1 + m) {
      const toL = p.x - (pl.x0 - m), toR = (pl.x1 + m) - p.x;
      const outL = pl.x0 - m > A.WALL_L + 30 * FP, outR = pl.x1 + m < A.WALL_R - 30 * FP; // 壁と台の間に降りられる側だけ
      return (toL <= toR && outL) || !outR ? -1 : 1;
    }
  }
  return sgn(CENTER - p.x);
};
/* ⑨ 相手が羽跳で跳んでいる（ガードされて止まった後は除く） */
function oHane(o){ return o.st === 'atk' && MV[o.mv] && MV[o.mv].hane && !o.haneBlk && o.mvf < MV[o.mv].s + MV[o.mv].a; }
/* ⑩ 飛び道具をよけるか、どうよけるか。近いほどよけにくい。飛ぶ斬撃はガード、八咫烏は回避。多ければ転がって攻める */
ZetsuAI.prototype.shotDecide = function(s, dist, crow){
  const f = s.frame; this.shotTimes = this.shotTimes.filter(t => f - t < T.spamF); this.shotTimes.push(f);
  const spam = this.shotTimes.length >= T.spamN;
  const t = Math.max(0, Math.min(1, (dist - T.avoidD[0]) / (T.avoidD[1] - T.avoidD[0]))), pAv = T.avoid[0] + (T.avoid[1] - T.avoid[0]) * t;
  const how = this.rnd() >= pAv ? 'none' : crow || spam ? 'dodge' : 'guard';
  this.shotDec = { f, crow, how }; this.shotLog[how === 'none' ? 'ignore' : how]++;
  return { how, spam };
};
/* ⑧ 相手が攻めてこないまま時間がたったら、攻める・誘う・溜める */
ZetsuAI.prototype.notIdle = function(s, p, o, dist, toward){
  const r = this.rnd;
  if (this.charging) { // 横＋技を押し続けて溜める。相手が近づく・攻める・飛び道具を撃ったらやめる（溜めは残る）
    this.charging--;
    const stop = !this.charging || (!this.chargeShoki && dist < T.chargeNear) || o.st === 'atk' || s.pj.some(q => q.o !== this.b) || (++this.chargeK > 3 && !(p.st === 'atk' && MV[p.mv] && (MV[p.mv].fuku || MV[p.mv].shoki)));
    if (stop) { this.charging = 0; return I(); }
    return I({ H: 1 });
  }
  if (this.backoff) { // 溜める前に下がって間合いを空ける
    this.backoff--;
    if (this.backoff) return I(Object.assign(p.st !== 'dash' ? { F: 1 } : {}, dirOf(-toward)));
    if (dist >= T.chargeNear && o.st !== 'atk' && p.ground && ['idle', 'walk', 'dash', 'land', 'crouch'].includes(p.st)) { this.charging = A.FUKU.max + 10; this.chargeShoki = false; this.chargeK = 0; return I({ K: toward > 0 ? 'r' : 'l', H: 1 }); }
    return null;
  }
  if (this.feint) { // 誘い: ダッシュで詰めて、すぐガードして待つ（手を出してきたら③の反撃）
    const F = this.feint; F.k++;
    if (F.k <= F.n) return I(Object.assign(F.k === 1 && p.st !== 'dash' ? { F: 1 } : {}, dirOf(toward)));
    this.feint = null; this.hold = T.feintG; this.armed = T.feintG + 40; return I({ G: 1 });
  }
  if (o.st === 'atk' || s.pj.some(q => q.o !== this.b) || s.frame < this.rushUntil) { this.idleF = 0; return null; }
  if (++this.idleF < this.idleLim) return null;
  this.idleF = 0; this.idleLim = rint(r, T.idleF[0], T.idleF[1]);
  // 横＋技の溜め: 初虧（溜めるほど遠くへ踏み込む）・食甚の溜め・復円
  const K0 = A.SHOKI, shokiF = Math.round((dist - K0.d0 - 50) / K0.dPer);
  const myWall = toward > 0 ? (p.x - A.WALL_L) / FP : (A.WALL_R - p.x) / FP;
  const gauge = (p.ecl === 1 && p.fuku < A.FUKU.max) || p.ecl === 2;
  const canCharge = p.kit === 'yata' && (p.ecl === 0 ? shokiF >= 0 && shokiF <= K0.max : gauge && (dist >= T.chargeNear + 40 || myWall > T.edge + 200)); // 近ければ下がってから溜める
  const sjReady = p.kit === 'yata' && p.ecl === 1 && p.fuku >= A.FUKU.max;
  let x = r(); const [ma, mf] = T.idleMix;
  if (!canCharge) x = x * (ma + mf);
  if (x < ma) { // 攻める: 食甚が撃てるならたまに食甚、ほかは詰めて当たる技を当てる
    this.idleKind = 'rush';
    if (sjReady && r() < 0.4) { this.idleKind = 'shokujin'; return I({ K: toward > 0 ? 'r' : 'l' }); }
    this.rushUntil = s.frame + T.rushF; return null;
  }
  if (x < ma + mf) { this.idleKind = 'feint'; this.feint = { k: 0, n: rint(r, T.feintF[0], T.feintF[1]) }; return this.notIdle(s, p, o, dist, toward); }
  if (p.ecl !== 0 && dist < T.chargeNear + 40) { this.idleKind = 'charge'; this.backoff = 16; return this.notIdle(s, p, o, dist, toward); }
  this.idleKind = 'charge'; this.charging = p.ecl === 0 ? Math.max(1, shokiF) : A.FUKU.max + 10; this.chargeShoki = p.ecl === 0; this.chargeK = 0;
  return I({ K: toward > 0 ? 'r' : 'l', H: 1 });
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
  for (const mode of ['run']) { // ④ 移動は常にダッシュ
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
    for (const mode of ['run']) {
      for (const pr of pres) {
        if (st.dash && !pr.run) continue;
        if (pr.k0 && (mode === 'run') !== !!pr.run) continue;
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
/* ⑫ 次に撃つ技を決める: 撃った回数 ÷ rate が一番小さいもの（少し揺らす）。撃つまで変えない */
ZetsuAI.prototype.kinds = function(s){
  const p = s.p[this.b];
  return T.kinds.filter(k => k !== 'hane' || (T.hane && p.kit === 'yata'));
};
ZetsuAI.prototype.score = function(k){ return (this.used[k] + 1) / this.rate[k]; };
ZetsuAI.prototype.pickWant = function(s){
  const ks = this.kinds(s);
  if (this.want && ks.includes(this.want)) return this.want;
  let best = null, bv = Infinity;
  for (const k of ks) { const v = this.score(k) * (1 + T.mixJit * this.rnd()); if (v < bv) { bv = v; best = k; } }
  this.want = best; this.wantSince = s.frame;
  return best;
};
/* ⑫ 決めた技が今当たるなら、その筋を返す。決めた技が mixWait コマ撃てないままなら、ほかの技も（score の小さい順に）試す */
ZetsuAI.prototype.mixPick = function(s){
  const want = this.pickWant(s); if (!want) return null;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), t0 = now();
  const order = [want];
  const rush = s.frame < this.rushUntil || s.frame < this.counterUntil; // ⑧ 攻める・⑩ 攻めに転じる間は、決めた技を待たずに当たる技を撃つ
  if (rush || s.frame - this.wantSince >= T.mixWait) for (const k of this.kinds(s).sort((a, b) => this.score(a) - this.score(b))) if (k !== want) order.push(k);
  for (const k of order) {
    if (now() - t0 > T.mixMs) break;
    const r = this.tryKind(s, k);
    if (r) return Object.assign(r, { kind: k });
  }
  return null;
};
/* ⑫ 技ごとに、今この場で出して当たるか（相手は何もしない見込み）を写しの盤面で確かめる */
ZetsuAI.prototype.tryKind = function(s, k){
  const b = this.b, p = s.p[b], o = s.p[1 - b], d = sgn(o.x - p.x) || p.face, dist = Math.abs(o.x - p.x) / FP;
  if (k === 'jab') {
    const seq = STARTERS[0].f(d), r = tryRoute(s, b, seq, 0, true);
    if (!r || typeof r !== 'object' || r.first !== 'jab1') return null;
    return Object.assign({ name: '弱斬り' + (o.ground && p.kit === 'yata' ? '→連撃' : '三段'), seq }, r); // ⑤ 当たれば羽跳の連撃へ
  }
  if (k === 'dash') {
    const pre = p.st === 'dash' && p.face === d ? [] : [Object.assign({ F: 1 }, dirOf(d)), dirOf(d)]; // 走っていなければ走り出してから
    const seq = pre.concat([Object.assign({}, dirOf(d), { C: d > 0 ? 'r' : 'l' })]), r = tryRoute(s, b, seq, 0, true);
    if (!r || typeof r !== 'object' || r.first !== 'dashatk') return null;
    return Object.assign({ name: 'ダッシュ斬り', seq }, r);
  }
  if (k === 'hane') {
    if (o.st === 'atk' || dist < T.haneDist[0] || dist > T.haneDist[1]) return null;
    return this.haneTip(s); // ⑥ なるべく先端で当てる
  }
  if (k === 'nair') {
    if (dist > T.nairDist || o.st === 'atk') return null;
    return nairPlan(s, b, d);
  }
  return null;
};
/* ⑫ 小さく跳んで相手の方へ流れ、空中斬（向きなしの斬）を押す。押すコマを変えて試し、一番早く当たる筋 */
function nairPlan(s, b, d){
  for (const f of T.nairF) {
    const seq = []; for (let k = 0; k < f; k++) seq.push(Object.assign(k === 0 ? { J: 1 } : {}, dirOf(d)));
    seq.push({ A: 1 });
    const r = tryRoute(s, b, seq, 0, true);
    if (r && typeof r === 'object' && r.first === 'nair') return Object.assign({ name: '空中斬（' + f + 'コマで押す）', seq }, r);
  }
  return null;
}
/* ⑤ 連撃の筋を一つ写しの盤面で通す。入力を毎コマ記録して返す
   p = { d: 三段目から羽跳までの遅らせ, a: 一度目の向き, back: 追い越したときの戻りの向き（null なら戻らず弱斬りへ）,
         d2, a2, b2: 二回目の羽跳の遅らせ・向き・戻り }  向きは f=相手の方 b=後ろ u=上 d=下 の組み合わせ */
const CW2 = 13; // 二度目の向きを入れ始めるコマ（羽跳を押してから）
function comboRun(snap, b, p){
  const s = cloneSim(snap), ob = 1 - b, P = s.p[b], O = s.p[ob], tw = sgn(O.x - P.x) || P.face;
  const dir = k => { const o = {}; if (k.includes('f')) o[tw > 0 ? 'R' : 'L'] = 1; if (k.includes('b')) o[tw > 0 ? 'L' : 'R'] = 1; if (k.includes('u')) o.U = 1; if (k.includes('d')) o.D = 1; return o; };
  const seq = []; let ph = 0, j3 = -1, hs = -1, t0 = 0, hits = 0, passed = false, x0 = 0, lastHit = 0, fails = false;
  for (let k = 0; k < 230; k++) {
    let i = {};
    if (ph === 0) { if (k % 2 === 0) i = { A: 1 }; if (j3 >= 0) ph = 1; }
    if (ph === 1) { if (k >= j3 + p.d) { i = Object.assign({ K: 'u' }, dir(p.a)); hs = k; ph = 2; x0 = sgn(O.x - P.x); } }
    else if (ph === 2) { const r = k - hs;
      if (r < 9) i = dir(p.a);
      else if (passed && p.back && r >= CW2 && r < CW2 + 6) i = dir(p.back);
      else if (!passed && !p.back && r > 12 && P.ground && ['idle', 'land', 'walk'].includes(P.st)) { ph = 3; t0 = k; j3 = -1; }
      else if (r > 70) break; }
    if (ph === 3) { if ((k - t0) % 2 === 0) i = { A: 1 }; if (j3 >= 0) ph = 4; }
    if (ph === 4) { if (k >= j3 + p.d2) { i = Object.assign({ K: 'u' }, dir(p.a2)); hs = k; ph = 5; x0 = sgn(O.x - P.x); } }
    else if (ph === 5) { const r = k - hs; if (r < 9) i = dir(p.a2); else if (r >= CW2 && r < CW2 + 6) i = dir(p.b2); else if (r > 60) break; }
    seq.push(i);
    s.step(stepIns(b, I(i)));
    for (const e of s.ev) { if (e.t === 'start' && e.p === b && e.mv === 'jab3') j3 = k; if (e.t === 'hit' && e.by === b) { hits++; lastHit = k; } if (e.t === 'block' && e.by === b) fails = true; }
    s.ev = [];
    if ((ph === 2 || ph === 5) && x0 && sgn(O.x - P.x) === -x0) passed = true;
    if (fails || s.over || (hits && k - lastHit > 45)) break;
  }
  return { hits: fails ? 0 : hits + 1, seq, passed }; // +1 = 写す前に当たった弱斬り一段目
}
function startCombo(s, b){
  const todo = [];
  for (let d = 4; d <= 24; d++) for (const a of ['f', 'fd', 'fu']) { todo.push({ d, a, back: 'b' }); todo.push({ d, a, back: 'bu' }); todo.push({ d, a, back: null }); }
  return { snap: cloneSim(s), k: 0, todo, more: [], best: null, done: false };
}
const C2 = []; for (const d2 of [8, 7, 9, 6, 10, 5, 11]) for (const a2 of ['fu', 'f', 'fd']) for (const b2 of ['b', 'bu', 'bd']) C2.push({ d2, a2, b2 });
ZetsuAI.prototype.comboStep = function(s, p){
  const C = this.combo, now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), t0 = now();
  // 数コマに分けて候補を試す（一コマ comboMs まで）。9連撃が見つかればそこでやめる
  while (!C.done && now() - t0 < T.comboMs) {
    const p1 = C.todo.shift() || C.more.shift();
    if (!p1) { C.done = true; break; }
    const r = comboRun(C.snap, this.b, p1); r.kAt = r.seq.findIndex(x => x.K); // 羽跳を押すコマ
    if (r.kAt >= C.k && (!C.best || r.hits > C.best.hits)) C.best = Object.assign({ p: p1 }, r);
    if (r.hits >= 9) C.done = true;
    if (p1.back === null && !r.passed && r.hits >= 4 && !p1.d2) { for (const q of C2) C.more.push(Object.assign({}, p1, q)); } // 追い越さなかった筋: 二回目の弱斬り→羽跳を足して試す
  }
  // 決める前でも、最初の弱斬り三段（どの候補も同じ入力）は進めてよい。羽跳を押す前までに決める
  const k = C.k++;
  if (C.best && C.best.kAt < k && !C.locked) C.best = null; // もう押す時を過ぎた筋は使えない
  const decided = C.locked || C.done || (C.best && C.best.hits >= 5 && C.best.kAt - k <= 1);
  if (decided && C.best) C.locked = true;
  if (decided && C.best && C.best.hits >= 5) {
    this.lastCombo = { hits: C.best.hits, p: C.best.p };
    if (k < C.best.seq.length) return I(C.best.seq[k]);
    this.combo = null; return null;
  }
  if (C.done) { this.combo = null; return null; } // つながる筋がなかった
  return I(k % 2 === 0 && p.mv !== 'jab3' ? { A: 1 } : {}); // まだ探している間は弱斬りを続ける（三段目が出たら待つ）
};
/* ⑥ 羽跳を一度、写しの盤面で通す（相手は何もしない見込み）。a = 一度目の向き、back = 当たったときの二度目の向き
   返す: { k: 一度目の何コマ目で当たったか（-1 = 当たらず）, dmg, seq } */
function haneRun(snap, b, a, back){
  const s = cloneSim(snap), P = s.p[b], O = s.p[1 - b], tw = sgn(O.x - P.x) || P.face;
  const dir = k => { const o = {}; if (k.includes('f')) o[tw > 0 ? 'R' : 'L'] = 1; if (k.includes('b')) o[tw > 0 ? 'L' : 'R'] = 1; if (k.includes('u')) o.U = 1; if (k.includes('d')) o.D = 1; return o; };
  const seq = []; let hitK = -1, dmg = 0, last = -1;
  for (let k = 0; k < 90; k++) {
    let i = {};
    if (k === 0) i = Object.assign({ K: 'u' }, dir(a));
    else if (k < MV.hane.s) i = dir(a);
    else if (hitK >= 0 && back && k >= CW2 && k < CW2 + 6) i = dir(back);
    seq.push(i);
    s.step(stepIns(b, I(i)));
    for (const e of s.ev) if (e.t === 'hit' && e.by === b) { if (hitK < 0) hitK = P.mvf - MV.hane.s; dmg += e.dmg | 0; last = k; }
    s.ev = [];
    if (hitK < 0 && P.st === 'atk' && P.mv === 'hane' && P.mvf >= MV.hane.s + HANE_D1) break; // 一度目で当たらなかった
    if (P.st !== 'atk' && k > MV.hane.s) break;
    if (s.over) break;
  }
  // 二度目の向きを入れる前で区切る（当たらなければ一度目だけ）
  const end = hitK >= 0 && back ? CW2 + 6 : MV.hane.s;
  return { k: hitK, dmg, seq: seq.slice(0, end) };
}
const HANE_D1 = A.HANE ? A.HANE.d1 : 9;
ZetsuAI.prototype.haneTip = function(s){
  const b = this.b, now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()), t0 = now();
  if (s.p[b].haneUsed) return null;
  let best = null, loose = this.looseAt === undefined || s.frame >= this.looseAt ? this.rnd() < T.haneLoose : false;
  if (!loose && this.looseAt !== undefined && s.frame >= this.looseAt) this.looseAt = s.frame + 60; // 先端でない羽跳は、60コマに一度だけくじを引く
  if (this.looseAt === undefined) this.looseAt = s.frame + 60;
  for (const a of ['f', 'fu']) {
    if (now() - t0 > T.haneMs) break;
    const r1 = haneRun(s, b, a, null);
    if (r1.k < 0) continue;
    const tip = r1.k >= T.tipK;
    if (!tip && !loose) continue; // 先端でなければ、ほとんど撃たない
    for (const back of ['b', 'bu', 'bd']) {
      if (now() - t0 > T.haneMs) break;
      const r = haneRun(s, b, a, back);
      if (r.k >= 0 && (!best || r.k > best.k || (r.k === best.k && r.dmg > best.dmg))) best = Object.assign(r, { tip, name: '羽跳（' + (tip ? '先端' : '近い') + '）' });
    }
  }
  return best;
};
const stepIns = (b, ib) => b === 1 ? [I(), ib] : [ib, I()];
function tryRoute(s0, b, seq, k0, any){
  const s = cloneSim(s0), ob = 1 - b; let dmg = 0, at = -1, last = -1, first = null;
  for (let k = 0; k < T.lookF; k++) {
    s.step(stepIns(b, I(seq[k] || {})));
    for (const e of s.ev) {
      if (e.by !== b) continue;
      if (e.t === 'block') return 'late';    // 守られた
      if (e.t === 'hit') { if (at < 0) { at = k0 + k; first = e.mv; } last = k; dmg += e.dmg | 0; }
    }
    s.ev = [];
    const o = s.p[ob];
    if (!any && at < 0 && oFree(o) && !s.lock) return 'late'; // 当たる前に相手が動けるようになった（間に合わない）
    if (at < 0 && k >= seq.length && ['idle', 'walk', 'crouch', 'land'].includes(s.p[b].st)) return 'whiff'; // 空振りで終わった
    if (at >= 0 && ((oFree(o) && !s.lock && k > last + 2) || k - last > T.comboGap)) break; // 連撃が終わった
    if (s.over) break;
  }
  return at < 0 ? 'whiff' : { dmg, at, first };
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
