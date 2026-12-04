-- 2026-12-04 八咫降臨ショップのアンロック（本番に足りない差分だけ）
-- 2026-12-04 品のアンロック（神様も同じ）: 衣装はその衣装を着たボスを倒すと、限定の一振りは並〜絶のボスを全部倒すと替えられる。
-- まだなら、衣装はそのボスの難易度、一振りは 'all' を返す（一振りは名前も姿も見せない）。替えられるなら null
create or replace function public.event_item_lock(i public.event_items, w public.event_wallet) returns text
language sql stable set search_path = '' as $$
  select case
    when i.kind = 'costume' then (select b.tier from public.event_bosses b where b.event = i.event and b.costume = i.arg and coalesce((w.boss ->> b.tier)::int, 0) = 0 order by b.ord limit 1)
    when i.kind = 'katana' then (select 'all' where exists (select 1 from public.event_bosses b where b.event = i.event and coalesce((w.boss ->> b.tier)::int, 0) = 0))
  end
$$;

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
  if public.event_prep_for(e, me) then -- 準備期間: 羽の数と開幕の日だけ。品・ボス・衣装の一覧は出さない
    insert into public.event_wallet (id, event) values (me, p_ev) on conflict (id, event) do nothing;
    select * into w from public.event_wallet where id = me and event = p_ev;
    return jsonb_build_object('visible', true, 'prep', true, 'name', e.name, 'starts', e.starts_at, 'feathers', w.feathers,
      'win_feather', e.win_feather, 'win_day', e.win_day, 'win_left', case when e.win_day <= 0 then null when w.win_date = (now() at time zone 'Asia/Tokyo')::date then greatest(e.win_day - w.win_n, 0) else e.win_day end);
  end if;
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
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'arg', case when l.lk = 'all' then null else i.arg end, 'amount', i.amount, 'price', i.price, 'lim', i.lim, 'ready', i.ready,
                                                           'name', case when l.lk = 'all' then null else i.name end, 'note', case when l.lk = 'all' then '' else i.note end,
                                                           'lock', l.lk, 'n', coalesce((w.bought ->> i.id)::int, 0)) order by i.ord, i.id), '[]')
              from public.event_items i cross join lateral (select public.event_item_lock(i, w) as lk) l where i.event = p_ev),
    'costumes', jsonb_build_object(
      'owned', case when g then (select coalesce(jsonb_agg(c.id order by c.ord), '[]') from public.costume_catalog c) else to_jsonb(coalesce(co.owned, '{}')) end,
      'wear', co.wear,
      'list', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'tier', c.tier, 'note', c.note) order by c.ord), '[]') from public.costume_catalog c))
  );
end;
$$;

-- ミニゲームの結果。p_score = 斬った羽・返した烏の点。羽 = mini_min + 点/50（mini_max まで、0 なら上限なし）、1日 mini_day 回まで（0 なら制限なし）
create or replace function public.event_buy(p_ev text, p_item text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events; w public.event_wallet; i public.event_items; k int;
begin
  e := public.event_get(p_ev);
  select * into i from public.event_items where event = p_ev and id = p_item;
  if not found then raise exception 'その品はありません'; end if;
  if not i.ready then raise exception 'その品はまだ準備中です'; end if;
  w := public.event_lock(p_ev);
  if public.event_item_lock(i, w) is not null then raise exception 'まだ替えられません。ボスを倒すと替えられるようになります'; end if;
  k := coalesce((w.bought ->> p_item)::int, 0);
  if i.lim is not null and k >= i.lim then raise exception 'その品はもう替えられません'; end if;
  if w.feathers < i.price then raise exception '羽が足りません'; end if;
  update public.event_wallet set feathers = feathers - i.price, bought = bought || jsonb_build_object(p_item, k + 1), updated_at = now() where id = me and event = p_ev;
  insert into public.saves (id) values (me) on conflict (id) do nothing;
  if i.kind = 'coins' then
    update public.saves set coins = coins + i.amount, updated_at = now() where id = me;
  elsif i.kind = 'steel' then
    update public.saves set steel = steel + i.amount, updated_at = now() where id = me;
  elsif i.kind = 'katana' then
    update public.saves set owned = jsonb_set(owned, array[i.arg], to_jsonb(coalesce((owned ->> i.arg)::int, 0) + 1)), updated_at = now() where id = me;
  elsif i.kind = 'title' then
    insert into public.profile_ext (id) values (me) on conflict (id) do nothing;
    update public.profile_ext set titles = (select coalesce(array_agg(distinct v), '{}') from unnest(titles || array[i.arg]) v), updated_at = now() where id = me;
  elsif i.kind = 'costume' then
    insert into public.costume_own (id) values (me) on conflict (id) do nothing;
    update public.costume_own set owned = (select coalesce(array_agg(distinct v), '{}') from unnest(owned || array[i.arg]) v), updated_at = now() where id = me;
  end if;
  return jsonb_build_object('ok', true, 'name', i.name, 'kind', i.kind, 'arg', i.arg, 'state', public.event_state(p_ev));
end;
$$;

revoke all on function public.event_item_lock(public.event_items, public.event_wallet) from public, anon, authenticated;
