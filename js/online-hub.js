/* =====================================================================
   一閃 オンラインと寄合を一つの画面に（まず神様だけ）
   左にオンライン（相手求む・団体戦・仲間の一覧）、右に寄合（皆で／密書）。
   名前・ID・ログアウト・招待コード・フレンド申請は「身支度」にたたむ。
   中身はこれまでの online-ui.js と chat.js のまま。ここでは並べ方と入口だけを変える。
   全員に出すときは hubOn() の神様の条件を外し、タイトルの寄合ボタンを消す。
   ===================================================================== */
(function(){
  const N = window.IssenNet, $ = id => document.getElementById(id);
  const on = $('online'), ch = $('chat'), main = $('o_main');
  if (!N || !on || !ch || !main) return;
  const chat = () => window.IssenChat;
  const hubOn = () => !!(N.user && N.isGod && N.isGod());
  const body = document.body;

  /* ---------- 部品 ---------- */
  const hub = document.createElement('div');
  hub.id = 'o_hub'; hub.hidden = true;
  hub.innerHTML =
    '<div class="ohbig"><button type="button" id="oh_rec" class="ohb pri">相手求む</button><button type="button" id="oh_team" class="ohb">団体戦</button></div>' +
    '<div class="ohh"><span class="ohk">仲間</span><span id="oh_cnt"></span><button type="button" id="oh_add" class="obtn">＋申請</button></div>';
  main.insertBefore(hub, main.firstChild);
  const prep = document.createElement('button');
  prep.type = 'button'; prep.id = 'oh_prep'; prep.className = 'gback ohprep'; prep.textContent = '身支度'; prep.hidden = true;
  const sp = on.querySelector('.gtop .ospacer'); if (sp) sp.after(prep);

  const joined = () => body.classList.contains('ojoin');
  function leave(){
    if (!joined()) return;
    body.classList.remove('ojoin', 'oprep', 'oadd', 'onochat');
    if (!on.hidden) on.hidden = true;
    if (!ch.hidden && chat()) chat().close();
  }
  function enter(){
    if (!hubOn() || on.hidden) return;
    const C = chat();
    body.classList.add('ojoin'); body.classList.remove('oprep', 'oadd', 'onochat');
    if (C && C.ok) C.open(); else body.classList.add('onochat');
    sync();
  }
  // タイトルの「オンライン」（online-ui.js の open の後に動く）
  $('m_online').addEventListener('click', () => setTimeout(enter, 0));
  // どちらかが閉じたら（戻る・対戦が始まった等）、もう片方も閉じる
  new MutationObserver(() => { if (joined() && (on.hidden || ch.hidden)) leave(); }).observe(on, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (joined() && ch.hidden) leave(); }).observe(ch, { attributes: true, attributeFilter: ['hidden'] });

  $('oh_prep').addEventListener('click', () => { body.classList.toggle('oprep'); body.classList.remove('oadd'); });
  $('oh_add').addEventListener('click', () => { body.classList.toggle('oadd'); if (body.classList.contains('oadd')) setTimeout(() => $('o_fcode').focus(), 0); });
  $('oh_rec').addEventListener('click', () => $('c_rec').click());
  $('oh_team').addEventListener('click', () => $('m_team').click());

  /* ---------- 仲間の行: 「招待」→「一閃」、密書の「密」を足す ---------- */
  function patchList(){
    if (!joined()) return;
    $('o_list').querySelectorAll('li').forEach(li => {
      const inv = li.querySelector('[data-act="inv"]'); if (!inv) return;
      if (inv.textContent !== '一閃') inv.textContent = '一閃';
      if (!li.querySelector('[data-hubdm]')) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'obtn ohdm'; b.textContent = '密'; b.dataset.hubdm = inv.dataset.id; b.title = '密書を書く';
        const del = li.querySelector('[data-act="del"]'); li.insertBefore(b, del || null);
      }
    });
  }
  new MutationObserver(patchList).observe($('o_list'), { childList: true });
  $('o_list').addEventListener('click', e => {
    const b = e.target.closest('[data-hubdm]'); if (!b) return;
    const C = chat(); if (C && C.ok) C.open('dm', b.dataset.hubdm);
  });

  /* ---------- 表示のそろえ ---------- */
  function sync(){
    const god = hubOn();
    body.classList.toggle('ohubgod', god);
    hub.hidden = !joined(); prep.hidden = !joined();
    if (joined()) {
      const rec = $('c_rec'), ob = $('oh_rec');
      ob.textContent = rec.textContent; ob.classList.toggle('pri', rec.classList.contains('pri'));
      ob.disabled = body.classList.contains('onochat');
      const n = (N.friends || []).filter(f => N.statusOf && N.statusOf(f.id) === 'online').length;
      $('oh_cnt').textContent = n ? n + '人が対戦できる' : '';
      patchList();
    }
    // 寄合の知らせ（未読）をタイトルの「オンライン」に写す
    const mb = $('m_online'), cb = $('m_chat_b');
    if (mb) {
      let bd = mb.querySelector('.ohbadge');
      const show = god && cb && !cb.hidden && cb.textContent !== '';
      if (show && !bd) { bd = document.createElement('span'); bd.className = 'cbadge ohbadge'; mb.querySelector('.mk').appendChild(bd); }
      if (bd) { bd.hidden = !show; if (show) { bd.textContent = cb.textContent; bd.className = cb.className + ' ohbadge'; } }
      const s = $('m_online_s'); if (god && s && N.profile) s.textContent = '仲間と寄合';
    }
  }
  N.on(sync);
  setInterval(sync, 1000);
})();
