/* =====================================================================
   一閃 ロッカー（2026-11-30、まず神様だけ）: 刀帳と衣装を一つの画面に
   * 「刀帳」… これまでの刀帳（game.js の IssenBook で一覧と刀の札をこの画面へ移す）
   * 「衣装」… 衣装屋のページ（costume.html?embed=1）をそのまま中に開く
   閉じたら銭・玉鋼を読み直す（衣装を買うと減るため）。
   全員に出すときは on() の神様の条件を外し、タイトルの刀帳・衣装ボタンを消す。
   ===================================================================== */
(function(){
  const N = window.IssenNet, $ = id => document.getElementById(id);
  const el = $('locker'), wrap = el && el.querySelector('.gwrap'), frame = $('l_frame');
  if (!el) return;
  const store = {
    get(k, d){ try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }
  };
  let tab = store.get('issen-locker-tab', 'kat'), dirty = false;
  const on = () => !!(N && N.user && N.isGod && N.isGod());

  function render(){
    el.querySelectorAll('.ltabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $('l_cos').hidden = tab !== 'cos';
    el.classList.toggle('cos', tab === 'cos');
    if (tab === 'kat') { if (window.IssenBook) IssenBook.showIn(wrap); }
    else {
      if (window.IssenBook) IssenBook.hide();
      if (!frame.src) frame.src = 'costume.html?embed=1&r=' + Date.now().toString(36);
      dirty = true;
    }
  }
  function open(){ el.hidden = false; el.scrollTop = 0; render(); }
  async function close(){
    el.hidden = true; if (window.IssenBook) IssenBook.hide();
    frame.removeAttribute('src');   // 次に開くときは衣装を読み直す
    if (dirty && N && N.sb && N.user && window.IssenSave) {
      dirty = false;
      try { const { data } = await N.sb.rpc('get_save'); if (data) IssenSave.applyServer(data); } catch (e) {}
    }
  }
  $('m_locker').addEventListener('click', open);
  $('l_back').addEventListener('click', close);
  el.querySelectorAll('.ltabs button').forEach(b => b.addEventListener('click', () => {
    tab = b.dataset.tab; store.set('issen-locker-tab', tab); el.scrollTop = 0; render();
  }));

  function sync(){
    const g = on();
    document.body.classList.toggle('locker', g);
    $('m_locker').hidden = !g;
  }
  if (N && N.on) N.on(sync); setInterval(sync, 1500); sync();
  window.IssenLocker = { open, close };
})();
