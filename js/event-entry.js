/* =====================================================================
   タイトルの「八咫降臨」と「衣装」の札（見える人だけに出す）
   公開前は神様アカウントだけ。見えるかどうかはサーバーの event_state が決める。
   ===================================================================== */
(function(){
  const N = window.IssenNet, btn = document.getElementById('m_event'), sub = document.getElementById('m_event_s');
  if (!N || !btn) return;
  let who = null, PREP = null;
  // 準備期間: 札は見えるが中には入れない。押すと「開幕まで羽をためておける」ことだけ知らせる（品の中身は見せない）
  btn.onclick = e => {
    if (!PREP) { (window.IssenGo || (u => { location.href = u; }))('event.html'); return; }
    let m = document.getElementById('ev_prep');
    if (!m) { m = document.createElement('div'); m.id = 'ev_prep'; m.setAttribute('role', 'dialog'); document.body.appendChild(m);
      m.addEventListener('click', ev => { if (ev.target === m || ev.target.closest('[data-x]')) m.hidden = true; }); }
    const d = PREP.starts && new Date(PREP.starts) > new Date() ? new Date(PREP.starts) : null; // 過ぎた日付は出さない
    m.innerHTML = `<div class="evp"><p class="evp-k">八咫降臨</p><p class="evp-h">開幕の準備中</p>` +
      `<p>${d ? `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}時に開幕。` : '開幕はまもなく。'}それまでは中に入れません。</p>` +
      `<p>開幕までのあいだも、勝つたびに羽が ${PREP.win_feather} 枚たまります${PREP.win_day > 0 ? `（1日 ${PREP.win_day} 枚まで、今日あと ${PREP.win_left} 枚）` : ''}。ためた羽は開幕してからそのまま使えます。</p>` +
      `<p class="evp-f">いまの羽　<b>${PREP.feathers}</b></p><button type="button" data-x>閉じる</button></div>`;
    m.hidden = false; e.stopPropagation();
  };
  async function check(force){
    const u = N.user ? N.user.id : null; if (u === who && force !== true) return; who = u;
    if (force !== true) btn.hidden = true; if (!u || !N.sb) { btn.hidden = true; return; }
    try {
      const { data, error } = await N.sb.rpc('event_state', { p_ev: 'yata' });
      if (error || !data || !data.visible || who !== u) return;
      btn.hidden = false; PREP = data.prep ? data : null;
      sub.textContent = data.prep ? `準備中　羽 ${data.feathers}` : data.ev && data.ev.live ? `イベント開催中　羽 ${data.feathers}` : `公開前（神様だけ）　羽 ${data.feathers}`;
    } catch (e) {}
  }
  // 衣装屋の札（公開前は神様だけ）
  const cb = document.getElementById('m_costume'); let cwho = null;
  async function checkCos(){
    const u = N.user ? N.user.id : null; if (!cb || u === cwho) return; cwho = u;
    cb.hidden = true; if (!u || !N.sb) return;
    try { const { data, error } = await N.sb.rpc('costume_state');
      if (error || !data || cwho !== u) return;
      try { localStorage.setItem('issen-costume', data.wear || ''); } catch (e) {}
      if (!data.visible) return;
      cb.hidden = false; if (!data.open) document.getElementById('m_costume_s').textContent = '公開前（神様だけ）';
    } catch (e) {}
  }
  // 2026-11-30 ユーザー指示: 八咫降臨の札はメニューの列ではなく、左上の「名・文・告」（名乗り・文箱・お知らせ）の下に置く
  function place(){
    const pc = document.getElementById('pf_corner'); if (!pc) return false;
    let box = document.getElementById('ev_corner');
    if (!box) { box = document.createElement('div'); box.id = 'ev_corner'; pc.after(box); box.appendChild(btn);
      const sync = () => { box.hidden = pc.hidden; }; sync(); new MutationObserver(sync).observe(pc, { attributes: true, attributeFilter: ['hidden'] }); }
    return true;
  }
  if (!place()) { const t = setInterval(() => { if (place()) clearInterval(t); }, 300); setTimeout(() => clearInterval(t), 10000); }
  // 羽が増えたら札の数を直す（勝った直後、新・一閃から戻ったとき、アプリに戻ったとき）
  window.addEventListener('issen-feather', () => check(true));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && who) check(true); });
  window.addEventListener('pageshow', e => { if (e.persisted && who) check(true); });
  N.on(check); N.on(checkCos); if (N.ready) { check(); checkCos(); }
})();
