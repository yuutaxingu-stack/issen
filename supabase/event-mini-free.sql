-- 八咫降臨: ミニゲーム「落羽返し」の羽の上限と1日の回数制限をなくす（2026-11-30）
-- 何度実行しても同じ結果。event.sql を実行済みの本番に、これだけ足せばよい
alter table public.events alter column mini_day set default 0, alter column mini_max set default 0;
update public.events set mini_day = 0, mini_max = 0 where id = 'yata';

-- イベントの様子。見えない人には { visible: false } だけ返す（タイトルで札を出すか決めるのに使う）
create or replace function public.event_state(p_ev text default 'yata') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events; w public.event_wallet; g boolean; paid int := 0; today date := (now() at time zone 'Asia/Tokyo')::date;
  co public.costume_own;
begin
  if me is null then return jsonb_build_object('visible', false); end if;
  select * into e from public.events where id = p_ev;
  if not found then return jsonb_build_object('visible', false); end if;
  g := public.is_god(me);
  paid := public.event_settle(p_ev);
  if not g and not public.event_live(e) then
    return jsonb_build_object('visible', false, 'ended', e.open and e.ends_at is not null and now() >= e.ends_at, 'paid', paid);
  end if;
  insert into public.event_wallet (id, event) values (me, p_ev) on conflict (id, event) do nothing;
  select * into w from public.event_wallet where id = me and event = p_ev;
  select * into co from public.costume_own where id = me;
  return jsonb_build_object(
    'visible', true, 'god', g, 'paid', paid,
    'ev', jsonb_build_object('id', e.id, 'name', e.name, 'open', e.open, 'starts', e.starts_at, 'ends', e.ends_at, 'live', public.event_live(e),
                             'feather_coin', e.feather_coin, 'mini_day', e.mini_day, 'mini_min', e.mini_min, 'mini_max', e.mini_max, 'win_feather', e.win_feather, 'win_day', e.win_day),
    'feathers', w.feathers, 'earned', w.earned, 'boss', w.boss, 'bought', w.bought, 'mini_best', w.mini_best,
    'mini_left', case when e.mini_day <= 0 then null when w.mini_date = today then greatest(e.mini_day - w.mini_n, 0) else e.mini_day end, -- null = 制限なし
    'bosses', (select coalesce(jsonb_agg(jsonb_build_object('tier', b.tier, 'name', b.name, 'costume', b.costume, 'first', b.first_f, 'again', b.again_f) order by b.ord), '[]')
               from public.event_bosses b where b.event = p_ev),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'arg', i.arg, 'amount', i.amount, 'price', i.price, 'lim', i.lim, 'ready', i.ready,
                                                           'name', i.name, 'note', i.note, 'n', coalesce((w.bought ->> i.id)::int, 0)) order by i.ord, i.id), '[]')
              from public.event_items i where i.event = p_ev),
    'costumes', jsonb_build_object(
      'owned', case when g then (select coalesce(jsonb_agg(c.id order by c.ord), '[]') from public.costume_catalog c) else to_jsonb(coalesce(co.owned, '{}')) end,
      'wear', co.wear,
      'list', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'tier', c.tier, 'note', c.note) order by c.ord), '[]') from public.costume_catalog c))
  );
end;
$$;

-- ミニゲームの結果。p_score = 斬った羽・返した烏の点。羽 = mini_min + 点/50（mini_max まで、0 なら上限なし）、1日 mini_day 回まで（0 なら制限なし）
create or replace function public.event_mini(p_ev text, p_score int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e public.events; w public.event_wallet; today date := (now() at time zone 'Asia/Tokyo')::date; n int; f int := 0; left_ int;
begin
  e := public.event_get(p_ev);
  w := public.event_lock(p_ev);
  if w.mini_at is not null and now() < w.mini_at + interval '5 seconds' and not public.is_god(auth.uid()) then raise exception '少し時間をおいてください'; end if;
  n := case when w.mini_date = today then w.mini_n else 0 end;
  if e.mini_day <= 0 or n < e.mini_day then
    f := greatest(e.mini_min, e.mini_min + least(greatest(p_score, 0), 100000) / 50);
    if e.mini_max > 0 then f := least(e.mini_max, f); end if;
    n := n + 1;
  end if;
  update public.event_wallet set mini_date = today, mini_n = n, mini_at = now(), mini_best = greatest(mini_best, least(greatest(p_score, 0), 100000)) where id = auth.uid() and event = p_ev;
  left_ := case when e.mini_day <= 0 then null else greatest(e.mini_day - n, 0) end;
  return jsonb_build_object('got', f, 'feathers', public.event_add(p_ev, f), 'mini_left', left_);
end;
$$;
