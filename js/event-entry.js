/* =====================================================================
   タイトルの「八咫降臨」の札（イベントが見える人だけに出す）
   公開前は神様アカウントだけ。見えるかどうかはサーバーの event_state が決める。
   ===================================================================== */
(function(){
  const N = window.IssenNet, btn = document.getElementById('m_event'), sub = document.getElementById('m_event_s');
  if (!N || !btn) return;
  let who = null;
  async function check(){
    const u = N.user ? N.user.id : null; if (u === who) return; who = u;
    btn.hidden = true; if (!u || !N.sb) return;
    try {
      const { data, error } = await N.sb.rpc('event_state', { p_ev: 'yata' });
      if (error || !data || !data.visible || who !== u) return;
      btn.hidden = false;
      sub.textContent = data.ev && data.ev.live ? `イベント開催中　羽 ${data.feathers}` : `公開前（神様だけ）　羽 ${data.feathers}`;
    } catch (e) {}
  }
  N.on(check); if (N.ready) check();
})();
