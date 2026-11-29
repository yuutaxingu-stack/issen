// 絶のボス「八咫」の命令①②が守られているか: node tests/boss-ai-test.js
const A = require('../js/action/sim.js'), B = require('../js/action/boss-ai.js');
const I = o => Object.assign({}, A.NOIN, o || {});
let fail = 0; const ok = (c, m) => { console.log(c ? 'ok' : 'NG', m); if (!c) fail++; };
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function sim(px, bx, kit0){
  const s = new A.Sim({ toWin: 9, kits: [kit0 || 'common', 'yata'], hp: [null, 1.8] });
  s.p[0].x = px * A.FP; s.p[1].x = bx * A.FP; s.p[0].face = Math.sign(bx - px); s.p[1].face = -s.p[0].face;
  return s;
}
// 相手が技を一度出し、ボスが最初に守り/避けたコマを測る
function trial(mvIn, px, bx, kit0, len){
  const s = sim(px, bx, kit0), ai = new B.ZetsuAI(1, rnd); let start = -1, react = -1, hit = 0, block = 0, dodge = 0;
  for (let k = 0; k < (len || 120); k++) {
    const ib = ai.input(s); s.step([k === 2 ? I(mvIn) : I(), ib]);
    for (const e of s.ev) {
      if (e.t === 'start' && e.p === 0 && start < 0) start = s.frame;
      if (e.t === 'hit' && e.p === 1) hit++;
      if (e.t === 'block' && e.p === 1) block++;
      if (e.t === 'dodge' && e.p === 1) dodge++;
    }
    s.ev = [];
    if (react < 0 && start >= 0 && (ib.G)) react = s.frame - start;
  }
  return { react, hit, block, dodge };
}
// ② 機械のような超反応はしない: 速い斬り（横斬り 8コマ）が出てから 12コマのうちは守らない
let early = 0;
for (let n = 0; n < 30; n++) { const t = trial({ C: 'r' }, 700, 800); if (t.react >= 0 && t.react < 12) early++; }
ok(early === 0, `② 横斬りに 0.2秒より早く反応した回数 ${early}/30`);
// ② 飛ぶ斬撃が出てから守り始めるまで（人間の反応 0.2〜0.37秒）
let rs = [];
for (let n = 0; n < 40; n++) {
  const s = sim(500, 1000), ai = new B.ZetsuAI(1, rnd); let sf = -1, rf = -1;
  for (let k = 0; k < 90; k++) { const ib = ai.input(s); s.step([k === 2 ? I({ K: 'h' }) : I(), ib]);
    if (sf < 0 && s.ev.some(e => e.t === 'shot' && e.p === 0)) sf = s.frame; if (sf >= 0 && rf < 0 && ib.G) rf = s.frame - sf; s.ev = []; }
  if (rf >= 0) rs.push(rf);
}
ok(rs.length === 40 && Math.min(...rs) >= 12 && Math.max(...rs) <= 23, `② 飛ぶ斬撃への反応 ${Math.min(...rs)}〜${Math.max(...rs)}コマ`);
// ② 飛び道具はほとんどガード
let sb = 0, sd = 0, sh = 0;
for (let n = 0; n < 40; n++) { const t = trial({ K: 'h' }, 500, 1000); sb += t.block; sd += t.dodge; sh += t.hit; }
ok(sb >= 30 && sd <= 8, `② 飛ぶ斬撃: ガード${sb}・回避${sd}・被弾${sh}（40回）`);
// ② 八咫烏は回避
let cd = 0, ch = 0, cl = 0;
for (let n = 0; n < 40; n++) {
  const s = sim(500, 1000, 'yata'), ai = new B.ZetsuAI(1, rnd); let d = 0, lock = 0;
  for (let k = 0; k < 150; k++) { const ib = ai.input(s); s.step([k === 2 ? I({ K: 'd' }) : I(), ib]);
    for (const e of s.ev) { if (e.t === 'dodge' && e.p === 1) d = 1; if (e.t === 'crowLock' && e.p === 1) lock = 1; } s.ev = []; }
  cd += d; cl += lock;
}
ok(cd >= 36 && cl <= 4, `② 八咫烏: 回避${cd}・捕まった${cl}（40回）`);
for (const d of [60, 120, 250]) { let c = 0;
  for (let n = 0; n < 15; n++) { const s = sim(700, 700 + d, 'yata'), ai = new B.ZetsuAI(1, rnd);
    for (let k = 0; k < 150; k++) { s.step([k === 2 ? I({ K: 'd' }) : I(), ai.input(s)]); if (s.ev.some(e => e.t === 'crowLock' && e.p === 1)) c++; s.ev = []; } }
  ok(c <= 2, `② 八咫烏を近くで撃たれても避ける（${d}px）: 捕まった ${c}/15`); }
// ① 端に行かない・相手を端へ
{
  const s = sim(700, 1000), ai = new B.ZetsuAI(1, rnd); let minWall = 1e9;
  for (let k = 0; k < 600; k++) { s.step([I({ L: k % 120 < 40 }), ai.input(s)]); s.ev = [];
    const p = s.p[1]; minWall = Math.min(minWall, (p.x - A.WALL_L) / A.FP, (A.WALL_R - p.x) / A.FP); }
  const oWall = Math.min((s.p[0].x - A.WALL_L) / A.FP, (A.WALL_R - s.p[0].x) / A.FP);
  ok(oWall < 200, `① 相手を端へ: 10秒後 相手と壁 ${Math.round(oWall)}px`);
  ok(minWall > 150, `① 自分は端へ入らない: 壁との最小 ${Math.round(minWall)}px`);
}
{ // 背中が端なら跳び越えて入れ替わる
  const s = sim(A.WALL_R / A.FP - 400, A.WALL_R / A.FP - 150), ai = new B.ZetsuAI(1, rnd);
  for (let k = 0; k < 240; k++) { s.step([I(), ai.input(s)]); s.ev = []; }
  ok(s.p[1].x < s.p[0].x, `① 端に追い込まれたら跳び越える: ボス ${Math.round(s.p[1].x / A.FP)} 相手 ${Math.round(s.p[0].x / A.FP)}`);
}
// ③ ガード・回避の後、相手が動けるようになる前に当たる反撃を選ぶ
function punish(kit0, px, bx, inp, force){
  const s = sim(px, bx, kit0), ai = new B.ZetsuAI(1, rnd); let started = -1, firstHit = -1, oFreeBefore = false, name = null;
  for (let k = 0; k < 200; k++) {
    if (force && k === force) ai.armed = 90;
    const ib = ai.input(s);
    if (ai.route && started < 0) { started = k; name = ai.route.name; }
    s.step([k === 2 ? I(inp) : I(), ib]);
    for (const e of s.ev) if (e.t === 'hit' && e.by === 1 && started >= 0 && firstHit < 0) firstHit = k;
    s.ev = [];
    if (started >= 0 && firstHit < 0 && ['idle', 'walk', 'crouch', 'dash', 'guard', 'jsq'].includes(s.p[0].st)) oFreeBefore = true;
  }
  return { started, firstHit, oFreeBefore, name, dmg: ai.lastPunish && ai.lastPunish.dmg };
}
{ let n = 0, okHit = 0, names = {};
  for (let k = 0; k < 20; k++) { const r = punish('yata', 650, 800, { K: 'u' }); if (r.started >= 0) { n++; if (r.firstHit >= 0 && !r.oFreeBefore) okHit++; names[r.name] = 1; } }
  ok(n >= 14 && okHit === n, `③ 羽跳を守った後に反撃 ${n}/20、相手が動ける前に当たった ${okHit}/${n}（${Object.keys(names).join('、')}）`); }
{ const r = punish('common', 600, 840, { C: 'r' }, 4);
  ok(r.started >= 0 && r.firstHit >= 0 && !r.oFreeBefore, `③ 横斬りの空振りに、動いてから反撃（${r.name}・${r.dmg}）`); }
{ const s = sim(700, 790), ai = new B.ZetsuAI(1, rnd); s.p[0].st = 'idle'; ai.armed = 90; const r = ai.plan(s);
  ok(!r, '③ 相手が動ける時は反撃しない'); }
process.exit(fail ? 1 : 0);
