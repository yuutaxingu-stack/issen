// 絶のボス「八咫」の連撃が、何もしない相手に最後までつながるか: node tests/boss-ai-test.js
const A = require('../js/action/sim.js'), B = require('../js/action/boss-ai.js');
const I = o => Object.assign({}, A.NOIN, o || {});
let fail = 0; const ok = (c, m) => { console.log(c ? 'ok' : 'NG', m); if (!c) fail++; };
function play(bx, ox, i0){
  const s = new A.Sim({ toWin: 1, kits: ['common', 'yata'], hp: [null, 1.8] });
  s.p[1].x = bx * A.FP; s.p[0].x = ox * A.FP; s.p[1].face = Math.sign(ox - bx); s.p[0].face = -s.p[1].face;
  const ai = new B.BossAI(1), log = [];
  for (let k = 0; k < 300; k++) { let ib = ai.input(s); if (!ib) ib = !i0 && k === 0 ? I({ A: 1 }) : I(); s.step([i0 ? i0(k) : I(), ib]);
    for (const e of s.ev) if (e.t === 'hit' && e.by === 1) log.push(e.mv + '#' + e.combo); s.ev = []; if (s.over) break; }
  return log.join(' ');
}
for (const [n, bx, ox] of [['中央', 700, 760], ['先端', 700, 786], ['右向き端', 1450, 1510], ['左向き', 900, 840]])
  ok(play(bx, ox) === 'jab1#1 jab2#2 jab3#3 utilt#4 hane#5 haneX#6', n + ': 弱斬り三段→上斬り→羽跳二度 ' + play(bx, ox));
ok(/^utilt#1/.test(play(700, 800, k => k < 3 ? I({ J: 1 }) : I({ L: k < 30 }))), '中央で跳んだ相手を上斬りで狩る');
process.exit(fail ? 1 : 0);
