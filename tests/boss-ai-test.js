// 絶のボス「八咫」の命令①②が守られているか: node tests/boss-ai-test.js
const A = require('../js/action/sim.js'), B = require('../js/action/boss-ai.js');
const I = o => Object.assign({}, A.NOIN, o || {});
let fail = 0; const ok = (c, m) => { console.log(c ? 'ok' : 'NG', m); if (!c) fail++; };
B.T.poke = false; // ①〜③は攻撃（④）を切って確かめる
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function sim(px, bx, kit0){
  const s = new A.Sim({ toWin: 9, kits: [kit0 || 'common', 'yata'], hp: [null, 1.5] });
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
    if (sf < 0 && s.ev.some(e => e.t === 'start' && e.p === 0)) sf = s.frame; /* 構えを見て反応する */ if (sf >= 0 && rf < 0 && ib.G) rf = s.frame - sf; s.ev = []; }
  if (rf >= 0) rs.push(rf);
}
ok(rs.length >= 20 && Math.min(...rs) >= 12 && Math.max(...rs) <= 23, `② 飛ぶ斬撃（構えから）への反応 ${Math.min(...rs)}〜${Math.max(...rs)}コマ`);
// ⑩ 飛ぶ斬撃はよけるときはガード（遠くは8割近く）
let sb = 0, sd = 0, sh = 0;
for (let n = 0; n < 40; n++) { const t = trial({ K: 'h' }, 500, 1000); sb += t.block; sd += t.dodge; sh += t.hit; }
ok(sb >= 22 && sd <= 4, `⑩ 飛ぶ斬撃（500px）: ガード${sb}・回避${sd}・被弾${sh}（40回）`);
// ② 八咫烏は回避（よけると決めたときに、ちゃんとよけられるか）
const AV0 = B.T.avoid; B.T.avoid = [1, 1];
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
B.T.avoid = AV0;
// ⑩ 飛び道具は近いほどよけにくい（遠く 8割・近く 4割）
{ const cl = {};
  for (const d of [100, 600]) { cl[d] = 0;
    for (let n = 0; n < 40; n++) { const s = sim(600, 600 + d, 'yata'), ai = new B.ZetsuAI(1, rnd);
      for (let k = 0; k < 150; k++) { s.step([k === 2 ? I({ K: 'd' }) : I(), ai.input(s)]); if (s.ev.some(e => e.t === 'crowLock' && e.p === 1)) cl[d]++; s.ev = []; } } }
  ok(cl[600] <= 14 && cl[100] >= cl[600] + 6, `⑩ 八咫烏に捕まった: 遠く(600px) ${cl[600]}/40・近く(100px) ${cl[100]}/40`); }
// ⑩ 飛ぶ斬撃を何度も撃たれたら、前へ転がって攻めに転じる
{ let dodge = 0, counter = 0;
  for (let n = 0; n < 10; n++) { const s = sim(400, 900), ai = new B.ZetsuAI(1, rnd); let lastDodge = -1;
    for (let k = 0; k < 600; k++) { const o = s.p[0]; const oi = k % 70 === 2 && ['idle', 'walk'].includes(o.st) ? I({ K: o.face > 0 ? 'h' : 'h' }) : I();
      s.step([oi, ai.input(s)]);
      for (const e of s.ev) { if (e.t === 'dodge' && e.p === 1) { dodge++; lastDodge = k; } if (e.t === 'hit' && e.by === 1 && lastDodge >= 0 && k - lastDodge < 150) { counter++; lastDodge = -1; } } s.ev = []; } }
  ok(dodge >= 8 && counter >= 4, `⑩ 撃たれ続けると前へ転がる ${dodge}回、そのあと攻めて当てた ${counter}回`); }
// ① 端に行かない・相手を端へ
{
  const s = sim(700, 1000), ai = new B.ZetsuAI(1, rnd); let minWall = 1e9;
  for (let k = 0; k < 600; k++) { s.step([I({ L: k % 120 < 40 }), ai.input(s)]); s.ev = [];
    const p = s.p[1], o = s.p[0]; minWall = Math.min(minWall, o.x < p.x ? (A.WALL_R - p.x) / A.FP : (p.x - A.WALL_L) / A.FP); } // 背中側の壁
  const oWall = Math.min((s.p[0].x - A.WALL_L) / A.FP, (A.WALL_R - s.p[0].x) / A.FP);
  ok(oWall < 200, `① 相手を端へ: 10秒後 相手と壁 ${Math.round(oWall)}px`);
  ok(minWall > 150, `① 自分は端へ入らない: 背中側の壁との最小 ${Math.round(minWall)}px`);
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
    if (ai.lastPunish && started < 0) { started = k; name = ai.lastPunish.name; }
    s.step([k === 2 ? I(inp) : I(), ib]);
    for (const e of s.ev) if (e.t === 'hit' && e.by === 1 && started >= 0 && firstHit < 0) firstHit = k;
    s.ev = [];
    if (started >= 0 && firstHit < 0 && ['idle', 'walk', 'crouch', 'dash', 'guard', 'jsq'].includes(s.p[0].st)) oFreeBefore = true;
  }
  return { started, firstHit, oFreeBefore, name, dmg: ai.lastPunish && ai.lastPunish.dmg };
}
{ let n = 0, okHit = 0, names = {};
  for (let k = 0; k < 20; k++) { const r = punish('yata', 650, 800, { K: 'u' }); if (r.started >= 0) { n++; if (r.firstHit >= 0 && !r.oFreeBefore) okHit++; names[r.name] = 1; } }
  ok(n >= 10 && okHit === n, `③ 羽跳を守った後に反撃 ${n}/20、相手が動ける前に当たった ${okHit}/${n}（${Object.keys(names).join('、')}）`); }
{ let n = 0, names = {}; for (let k = 0; k < 30; k++) { const r = punish('common', 600, 840, { C: 'r' }, 4); if (r.started >= 0 && r.firstHit >= 0 && !r.oFreeBefore) { n++; names[r.name] = 1; } }
  ok(n >= 12, `③ 横斬りの空振りに、走ってから反撃 ${n}/30（${Object.keys(names).join('、')}）`); }
{ const s = sim(700, 790), ai = new B.ZetsuAI(1, rnd); s.p[0].st = 'idle'; ai.armed = 90; const r = ai.plan(s);
  ok(!r, '③ 相手が動ける時は反撃しない'); }
// ④ 移動は常にダッシュ・間合いはときどき変わる
{ const s = sim(400, 1100), ai = new B.ZetsuAI(1, rnd); let walk = 0, dash = 0; const keeps = new Set();
  for (let k = 0; k < 1200; k++) { s.step([I({ R: k % 200 < 60, L: k % 200 >= 100 && k % 200 < 160 }), ai.input(s)]); s.ev = []; if (s.p[1].st === 'walk') walk++; if (s.p[1].st === 'dash') dash++; if (ai.keepNow != null) keeps.add(ai.keepNow); }
  ok(walk === 0 && dash > 30, `④ 歩かずダッシュで動く: 歩き${walk}コマ・ダッシュ${dash}コマ`);
  ok(keeps.size >= 5, `④ 間合いをときどき変える: 20秒で ${keeps.size} 通り（${[...keeps].slice(0, 6).join('・')}px…）`); }
// ④ 同じ場面で同じ技を打たれたら読んですぐガード
{ const s = sim(700, 1000), ai = new B.ZetsuAI(1, rnd); const got = []; let cd = 0, n = 0, hitNow = false;
  for (let k = 0; k < 6000 && n < 12; k++) {
    const o = s.p[0], d = Math.abs(s.p[1].x - o.x) / A.FP; let i0 = I();
    const tw = s.p[1].x > o.x ? 1 : -1;
    if (cd > 0) cd--; else if (o.st === 'idle' || o.st === 'walk') { if (d < 110) { i0 = I({ C: tw > 0 ? 'r' : 'l' }); cd = 60; n++; got.push(0); } else i0 = I(tw > 0 ? { R: 1 } : { L: 1 }); } // 歩いて近づき、同じ距離で横斬り
    s.step([i0, ai.input(s)]);
    for (const e of s.ev) if (e.t === 'hit' && e.by === 0 && got.length) got[got.length - 1] = 1;
    s.ev = []; if (s.over) break;
  }
  const first = got.slice(0, 3).reduce((a, b) => a + b, 0), later = got.slice(3).reduce((a, b) => a + b, 0);
  ok(ai.reads > 0 && got.length >= 8 && later / (got.length - 3) <= 0.3, `④ 同じ横斬りを繰り返すと読む: 最初の3回で当たった ${first}/3、4回目から ${later}/${got.length - 3}（読んだ回数 ${ai.reads}）`); }
// ④ 当たる距離なら攻撃を当てる
B.T.poke = true;
{ let n = 0; for (let k = 0; k < 10; k++) { const s = sim(700, 830), ai = new B.ZetsuAI(1, rnd); let h = false;
    for (let f = 0; f < 60; f++) { s.step([I(), ai.input(s)]); if (s.ev.some(e => e.t === 'hit' && e.by === 1)) h = true; s.ev = []; } if (h) n++; }
  ok(n >= 9, `④ 当たる距離の相手に攻撃を当てる ${n}/10`); }
{ const s = sim(200, 1300), ai = new B.ZetsuAI(1, rnd); let atk = 0;
  for (let f = 0; f < 20; f++) { s.step([I(), ai.input(s)]); if (s.p[1].st === 'atk') atk++; s.ev = []; }
  ok(atk === 0, '④ 遠くからは飛び道具を撃たない（当たる距離の攻撃だけ）'); }
// ⑤ 弱斬り一段目が地上の相手に当たったら羽跳の連撃（9連撃、無理なら追い越して戻る5連撃）
B.T.poke = false;
for (const [bx, D, want] of [[900, 146, 9], [900, 100, 9], [A.WALL_L / A.FP + 160, 100, 5]]) {
  const s = sim(bx - D, bx), ai = new B.ZetsuAI(1, rnd); const h = [];
  for (let k = 0; k < 300; k++) { let ib = ai.input(s); if (k === 0) ib = I({ A: 1 }); s.step([I(), ib]); for (const e of s.ev) if (e.t === 'hit' && e.by === 1) h.push(e.mv); s.ev = []; }
  ok(h.length >= want && h.includes('haneX'), `⑤ 弱斬り（${D}px${want === 5 ? '・端の近く' : ''}）から ${h.length}連撃: ${h.join(' ')}`);
}
// ⑥ 立ち回りの羽跳は先端（一度目の跳びの7〜8コマ目）で当てる
B.T.poke = true;
{ const k = {}; let all = 0, tip = 0;
  for (const D of [200, 260, 300, 340, 380, 420, 500]) for (let n = 0; n < 6; n++) {
    const s = sim(600, 600 + D), ai = new B.ZetsuAI(1, rnd);
    for (let f = 0; f < 400; f++) { const prev = ai.lastHane; const ib = ai.input(s); if (ai.lastHane !== prev) { all++; if (ai.lastHane.k >= B.T.tipK) tip++; k[ai.lastHane.k] = (k[ai.lastHane.k] || 0) + 1; } s.step([I(), ib]); s.ev = []; }
  }
  ok(all >= 20 && tip / all >= 0.8, `⑥ 立ち回りの羽跳 ${all}回のうち先端 ${tip}回（当たるコマ ${JSON.stringify(k)}）`);
}
// ⑥ ガードされて反撃された・出だしを潰されたら、撃つ回数を減らす
{ const ai = new B.ZetsuAI(1, rnd), o = { st: 'idle', hold: 0 };
  const f = (fr, st, mv, mvf, x) => ai.watchHane({ frame: fr, p: [o, Object.assign({ st, mv, mvf, hitDone: false, haneBlk: false }, x)] });
  f(1, 'atk', 'hane', 3); f(2, 'hit', null, 0); const r1 = ai.haneRate;
  f(10, 'atk', 'hane', 20, { haneBlk: true }); f(20, 'land', null, 0); f(30, 'hit', null, 0); const r2 = ai.haneRate;
  f(200, 'idle', null, 0); f(201, 'hit', null, 0);
  ok(r1 === 0.5 && r2 === 0.5 * B.T.blkCut * B.T.haneCut && ai.haneRate === r2, `⑥ 潰された→${r1}、ガードされて反撃された→${r2}、関係ない被弾→${ai.haneRate}`);
}
// ⑦ 弱斬りをガードされたら二段目で止める。三段目で削り切れるときだけ三段目
B.T.hane = false;
for (const gd0 of [10000, 1600]) {
  const st = { jab1: 0, jab2: 0, jab3: 0, brk: 0, bad: 0 };
  for (let n = 0; n < 10; n++) { const s = sim(700, 800), ai = new B.ZetsuAI(1, rnd); s.p[0].gd = gd0;
    for (let k = 0; k < 300; k++) { const g = s.p[0].gd, gs = s.p[0].st; s.step([I({ G: 1 }), ai.input(s)]);
      for (const e of s.ev) { if (e.t === 'start' && e.p === 1 && st[e.mv] !== undefined && !(e.mv === 'jab1' && k > 280)) { st[e.mv]++; /* 終わり際の一段目は二段目が出る前に試しが終わるので数えない */ if (e.mv === 'jab3' && gs !== 'stun' && g > A.MV.jab3.gd) st.bad++; } if (e.t === 'break' && e.by === 1) st.brk++; } s.ev = []; } }
  if (gd0 === 10000) ok(st.jab2 >= 20 && st.jab2 >= st.jab1 * 0.9 && st.bad === 0, `⑦ ガードされた弱斬り: 一段目${st.jab1}・二段目${st.jab2}・削り切れないのに三段目${st.bad}`);
  else ok(st.brk >= 5 && st.bad === 0, `⑦ 三段目で削り切れるなら撃つ: ガードを割った ${st.brk}回`);
}
B.T.hane = true;
// ⑨ 相手の羽跳を通常の斬りで潰さない（ガードして反撃するか、食らう）
{ let stuff = 0, blk = 0, hurt = 0, n = 0; B.T.hane = false; // ボス自身の羽跳との相打ちは数えない
  for (let t = 0; t < 12; t++) { const s = sim(600, 930, 'yata'), ai = new B.ZetsuAI(1, rnd);
    for (let k = 0; k < 400; k++) { const o = s.p[0], tw = s.p[1].x > o.x ? 'R' : 'L';
      const oi = k % 100 < 9 && ['idle', 'walk', 'land'].includes(o.st) && Math.abs(s.p[1].x - o.x) / A.FP > 200 ? I(Object.assign(k % 100 === 0 ? { K: 'u' } : {}, { [tw]: 1 })) : I();
      if (k % 100 === 0) n++;
      const inHane = o.st === 'atk' && o.mv === 'hane' && !o.haneBlk && o.mvf < A.MV.hane.s + A.MV.hane.a, of = o.mvf;
      s.step([oi, ai.input(s)]);
      for (const e of s.ev) { if (e.t === 'hit' && e.by === 1 && inHane && s.p[1].mvf <= of) stuff++; /* 相手の羽跳を見てから出した技で潰した */ if (e.t === 'block' && e.by === 0 && e.mv === 'hane') blk++; if (e.t === 'hit' && e.by === 0 && e.mv === 'hane') hurt++; } s.ev = []; } }
  B.T.hane = true;
  ok(stuff === 0 && blk + hurt > 0, `⑨ 相手の羽跳: 斬りで潰した ${stuff}回・ガード ${blk}回・食らった ${hurt}回`); }
// ⑧ 相手が攻めてこなくても棒立ちしない（攻める・誘う・横＋技の溜め）
{ const kinds = {}; let still = 0, tot = 0;
  for (let t = 0; t < 6; t++) { const s = sim(500, 900, 'common'), ai = new B.ZetsuAI(1, rnd); let pk = null;
    for (let k = 0; k < 900; k++) { const ib = ai.input(s); const p = s.p[1];
      if (ai.charging && pk !== 'c') kinds.charge = (kinds.charge || 0) + 1; if (ai.feint && pk !== 'f') kinds.feint = (kinds.feint || 0) + 1; if (ai.rushUntil > s.frame && pk !== 'r') kinds.rush = (kinds.rush || 0) + 1;
      pk = ai.charging ? 'c' : ai.feint ? 'f' : ai.rushUntil > s.frame ? 'r' : null;
      s.step([s.p[1].st === 'atk' ? I({ G: 1 }) : I((k >> 6) % 2 ? { R: 1 } : { L: 1 }), ib]); s.ev = [];
      tot++; if (p.st === 'idle' && !Object.keys(ib).some(x => ib[x])) still++; } }
  ok(still / tot < 0.12 && kinds.rush && kinds.feint, `⑧ 棒立ち ${Math.round(still / tot * 100)}%・攻める${kinds.rush | 0}・誘う${kinds.feint | 0}・溜める${kinds.charge | 0}`); }
// ⑧ 横＋技の溜め: 初虧を溜めて踏み込む・食甚の溜め・復円
{ const T0 = B.T.idleMix, P0 = B.T.poke, H0 = B.T.hane; B.T.idleMix = [0, 0, 1]; B.T.poke = false; B.T.hane = false; const res = { 0: new Set(), 1: new Set(), 2: new Set() };
  for (const ecl of [0, 1, 2]) { const s = sim(500, ecl ? 850 : 760, 'common'); s.p[1].ecl = ecl; const ai = new B.ZetsuAI(1, rnd); ai.idleLim = 1; ai.keepNow = ecl ? 350 : 260; ai.keepUntil = 1e9;
    for (let k = 0; k < 200; k++) { s.step([I(), ai.input(s)]); for (const e of s.ev) if (e.p === 1 && ['charged', 'sjReady', 'fukuen'].includes(e.t) || (e.t === 'hit' && e.by === 1 && e.mv === 'shoki')) res[ecl].add(e.t); s.ev = []; } }
  B.T.idleMix = T0; B.T.poke = P0; B.T.hane = H0;
  ok(res[0].has('hit') && res[1].has('sjReady') && res[2].has('fukuen'), `⑧ 横＋技の溜め: 初虧→${[...res[0]]}・食甚の溜め→${[...res[1]]}・復円→${[...res[2]]}`); }
// ⑪ 台の上にはなるべくいない（乗せても、すぐ降りる）
{ let on = 0, tot = 0, longest = 0;
  for (let t = 0; t < 6; t++) { const s = sim(300 + t * 150, 480, 'common'); s.p[1].x = 480 * A.FP; s.p[1].y = A.PLATS[0].y; s.p[1].ground = true; s.p[1].plat = 0;
    const ai = new B.ZetsuAI(1, rnd); let run = 0;
    for (let k = 0; k < 600; k++) { s.step([I(), ai.input(s)]); s.ev = []; tot++; if (s.p[1].ground && s.p[1].plat >= 0) { on++; run++; longest = Math.max(longest, run); } else run = 0; } }
  ok(on / tot < 0.05 && longest <= 20, `⑪ 台の上にいた時間 ${(on / tot * 100).toFixed(1)}%（続けて最長 ${longest}コマ）`); }
// ⑫ 立ち回りの攻撃（ダッシュ斬り・弱斬り・羽跳・空中斬）は同じくらいの回数。ガード・反撃されやすい技は減らす
function mixGame(guardMv, games){
  const ai = new B.ZetsuAI(1, rnd); // ラウンドをまたいで覚える
  for (let g = 0; g < games; g++) { ai.reset();
    const s = new A.Sim({ toWin: 99, kits: ['common', 'yata'], hp: [9, 9] });
    s.p[0].x = 600 * A.FP; s.p[1].x = 1000 * A.FP; s.p[0].face = 1; s.p[1].face = -1;
    let gh = 0, mv = 0, cd = 0;
    for (let k = 0; k < 2400; k++) {
      const o = s.p[0], p = s.p[1], d = Math.abs(p.x - o.x) / A.FP, tw = p.x > o.x ? 1 : -1; let i0 = {};
      if (gh > 0) { gh--; i0 = { G: 1 }; }
      else if (p.st === 'atk' && d < 300 && guardMv.includes(p.mv) && rnd() < 0.5) { gh = 25; i0 = { G: 1 }; } // この技だけよく守る
      else if (cd > 0) cd--;
      else if (p.st !== 'idle' && p.st !== 'dash' && d < 130 && o.st === 'idle' && rnd() < 0.3) { i0 = { C: tw > 0 ? 'r' : 'l' }; cd = 40; } // 隙に斬る（反撃）
      else { if (k % 90 === 0) mv = Math.floor(rnd() * 3) - 1; i0 = mv ? (mv > 0 ? { R: 1 } : { L: 1 }) : {}; }
      s.step([I(i0), ai.input(s)]); s.ev = []; if (s.over) break;
    }
  }
  return ai.used;
}
{ const u = mixGame([], 4), v = Object.values(u), lo = Math.min(...v), hi = Math.max(...v);
  ok(lo >= 10 && hi <= lo * 1.5, `⑫ 守られないとき、立ち回りの攻撃の回数: ダッシュ斬り${u.dash}・弱斬り${u.jab}・羽跳${u.hane}・空中斬${u.nair}`); }
{ const u = mixGame(['dashatk', 'nair'], 4);
  ok(u.dash + u.nair < (u.jab + u.hane) * 0.7, `⑫ ダッシュ斬り・空中斬ばかり守られて反撃されると減らす: ダッシュ斬り${u.dash}・弱斬り${u.jab}・羽跳${u.hane}・空中斬${u.nair}`); }
process.exit(fail ? 1 : 0);
