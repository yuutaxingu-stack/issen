// 新・一閃のネット対戦: 決着のあと結果の画面が出て、結果を知らせる（onOver）までを確かめる（サーバーを使わない）
// 二つの action.html をつなぎ、入力を片道 LAT ミリ秒遅らせて届ける。朱が藍の目の前で斬り続け、藍の体力1・朱の一本先取から始める。
// 使い方: node tests/action-online-over-test.js [片道ミリ秒=80]
// 前は「今のコマまで全部確定」を待っていたので、遅れがあると結果の画面が出ずに止まっていた。
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const LAT = +(process.argv[2] || 80);
const root = path.resolve(__dirname, '..');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.endsWith('online-config.js') || u.endsWith('update-check.js')) { r.setHeader('content-type', 'text/javascript'); return r.end(''); } // サーバーにはつながない
  fs.readFile(path.join(root, u), (e, b) => { if (e) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', u.endsWith('.js') ? 'text/javascript' : u.endsWith('.css') ? 'text/css' : u.endsWith('.png') ? 'image/png' : 'text/html'); r.end(b); });
}).listen(0);

(async () => {
  const url = `http://127.0.0.1:${srv.address().port}/action.html`;
  const browser = await chromium.launch();
  const pages = [];
  for (let i = 0; i < 2; i++) {
    const p = await browser.newPage({ viewport: { width: 844, height: 390 } });
    p.on('pageerror', e => console.log('P' + i, 'エラー', String(e)));
    await p.goto(url); await p.waitForFunction(() => window.__action);
    pages.push(p);
  }
  const over = [null, null];
  for (let i = 0; i < 2; i++) {
    const other = pages[1 - i];
    await pages[i].exposeFunction('__send', (f, c) => { setTimeout(() => other.evaluate(([f, c]) => { const n = __action.ON && __action.ON.np; if (n) n.remote(f, c); }, [f, c]).catch(() => {}), LAT); });
    await pages[i].exposeFunction('__over', (log, wins) => { over[i] = { log, wins, t: Date.now() }; });
  }
  const startAt = Date.now() + 1500;
  for (let i = 0; i < 2; i++) await pages[i].evaluate(([me, startAt]) => {
    const ON = __action.onlineStart({ me, kits: ['common', 'common'], kats: ['mumei', 'mumei'], names: ['朱', '藍'], dashRoll: [false, false], kat: 'mumei',
      startAt, now: () => Date.now(), delay: 2, onLocal: (f, c) => __send(f, c), onOver: (l, w) => __over(l, w), onExit: () => {} });
    const s = __action.sim, FP = IssenAction.FP; // 二人とも同じ盤面から
    s.wins = [1, 0]; s.p[1].hp = 1; s.p[0].x = s.p[1].x - 70 * FP;
  }, [i, startAt]);
  // 朱が斬り続ける
  const t0 = Date.now(); let timer = setInterval(() => pages[0].keyboard.press('KeyJ').catch(() => {}), 120);
  while (Date.now() - t0 < 20000 && !(over[0] && over[1])) await new Promise(r => setTimeout(r, 200));
  clearInterval(timer);
  const st = await Promise.all(pages.map(p => p.evaluate(() => ({ ph: __action.ON && __action.ON.L.ph, shown: !document.getElementById('over').hidden, head: document.getElementById('ov_h').textContent, back: document.getElementById('ov_menu').textContent }))));
  console.log('片道', LAT, 'ms');
  st.forEach((s, i) => console.log('P' + i, s.ph, '結果の画面', s.shown ? 'あり' : 'なし', s.head, '/', s.back, over[i] ? '知らせた ' + over[i].log.map(x => x.name + ':' + x.winner).join(' ') : '知らせていない'));
  const ok = st.every(s => s.shown) && over[0] && over[1] && JSON.stringify(over[0].log) === JSON.stringify(over[1].log);
  console.log(ok ? 'OK' : 'NG');
  await browser.close(); srv.close();
  process.exit(ok ? 0 : 1);
})();
