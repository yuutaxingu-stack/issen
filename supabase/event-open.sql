-- =====================================================================
-- 2026-12-04 八咫降臨を全員に公開する（本番に足りない差分だけ）
-- 先に event.sql・costume.sql・event-unlock.sql・costume-wafuku.sql・bokuto.sql が入っている前提。何度実行しても同じ。
--   ・イベントを開く（準備期間を終えて開幕。いまから始まり、終わりの日はまだ決めない）
--   ・市販の木刀の箱 ev1 を開く（刀帳・図鑑にみんなに出る。ガチャには出ない）
--   ・イベントの二つ名を図鑑に出す
--   ・衣装屋の「限定」に八咫降臨の衣装5着を、開催中はみんなに見せる（買えるのはイベントのショップだけ）
-- 閉じるとき: update public.events set ends_at = now() where id = 'yata';（残りの羽は次に開いたとき銭に替わる）
-- =====================================================================

-- イベントを開く（開幕の時刻は最初に流したときのまま。もう一度流しても変わらない）
update public.events set open = true, prep = false, prep_logins = '{}', starts_at = coalesce(starts_at, now())
where id = 'yata';
update public.events set starts_at = now() where id = 'yata' and starts_at > now();

-- 市販の木刀の箱を開く
update public.gacha_boxes set open = true where id = 'ev1';

-- イベントの二つ名を図鑑に出す
update public.title_catalog set katana = null where id in ('ev_kourin', 'ev_karasu', 'ev_nisshoku');

-- ショップの一振りの説明（鞘は透明なフィルム）
update public.event_items set note = '絶の一振り。透明な鞘ごしに木刀が見える' where event = 'yata' and id = 'katana';

-- 衣装屋を開く（まだなら）
update public.costume_config set open = true where id = 1;

-- 衣装屋の様子: 開催中のイベントの衣装はみんなに見せる
create or replace function public.costume_state() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); g boolean; o public.costume_own; s public.saves; op boolean;
begin
  if me is null then return jsonb_build_object('visible', false); end if;
  g := public.is_god(me);
  select c.open into op from public.costume_config c where c.id = 1;
  select * into o from public.costume_own where id = me;
  if not g and not coalesce(op, false) then return jsonb_build_object('visible', false, 'wear', o.wear); end if;
  select * into s from public.saves where id = me;
  return jsonb_build_object('visible', true, 'god', g, 'open', coalesce(op, false), 'wear', o.wear,
    'coins', coalesce(s.coins, 0), 'steel', coalesce(s.steel, 0),
    'owned', case when g then (select coalesce(jsonb_agg(c.id order by c.ord), '[]') from public.costume_catalog c) else to_jsonb(coalesce(o.owned, '{}')) end,
    'list', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'tier', c.tier, 'note', c.note, 'coin', c.coin_price, 'steel', c.steel_price, 'event', c.event) order by c.ord), '[]')
             from public.costume_catalog c where c.event is null or g or c.id = any(coalesce(o.owned, '{}'))
               or exists (select 1 from public.events e where e.id = c.event and public.event_live(e))));  -- イベントの品は開催中ならみんなに、それ以外は神様と持っている人にだけ見せる
end;
$$;


-- 確かめ: open が true、prep が false、live が true なら公開できている
select e.id, e.open, e.prep, e.starts_at, e.ends_at, public.event_live(e) as live,
       (select open from public.gacha_boxes where id = 'ev1') as "木刀の箱",
       (select open from public.costume_config where id = 1) as "衣装屋"
from public.events e where e.id = 'yata';
