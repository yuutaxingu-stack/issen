-- =====================================================================
-- 一閃 イベント「八咫降臨」（2026-11-29）
-- 先に schema.sql・save-data.sql・ranking.sql・profile.sql を実行してある前提です。
-- Supabase の「SQL Editor」にこのファイルの中身をすべて貼り付けて「Run」を押してください。
-- 何度実行しても大丈夫です。表は消さず、足りない物だけ作り、処理（関数）と品・ボス・衣装の一覧だけを最新にします。
-- イベントの「公開」（events.open）と期間は、再実行しても変わりません。
--
--   羽:       イベントだけの通貨。ミニゲーム・ボス戦で手に入り、ショップで品と替える
--             イベントが終わると、残った羽は銭に替わる（1羽 = events.feather_coin 銭）
--   ボス戦:   新・一閃で、並・上・極・幻・絶の五人。前の一人を倒すと次に挑める
--   衣装:     ボスの装束。ショップで買うと自分の剣士に着せられる
--
-- 守り: 公開前（events.open = false）は神様アカウントだけが入れる。ほかの人はサーバーで断る。
--       表はどれもゲームから直接は読み書きできない（RLS で閉じる）。下の処理を通してだけ。
-- =====================================================================

-- ---------- イベントの一覧 ----------
create table if not exists public.events (
  id text primary key check (id ~ '^[a-z0-9_]{1,32}$'),
  name text not null,
  open boolean not null default false,          -- false の間は神様だけ（公開は運営が決める）
  starts_at timestamptz,                        -- 空なら公開した時から
  ends_at timestamptz,                          -- 空なら終わりなし
  feather_coin int not null default 10,         -- 終わったあと 1羽 = 何銭
  mini_day int not null default 0,              -- ミニゲームで羽がもらえるのは1日（日本時間）何回まで（0 = 制限なし）
  mini_min int not null default 3,              -- ミニゲーム1回の羽（下限・上限）
  mini_max int not null default 0,              -- 1回で羽の上限（0 = 上限なし）
  win_feather int not null default 1,           -- ふだんの勝ち（CPU戦・ネット対戦）1回の羽
  win_day int not null default 0,               -- ふだんの勝ちで羽がもらえるのは1日何回まで（0 なら上限なし）
  created_at timestamptz not null default now()
);
alter table public.events enable row level security;
-- 準備期間（2026-11-30）: 開幕前でも、ふだんの勝ちで羽をためておける。入口は見えるが中には入れない
--   prep = true で全員が準備期間。prep_logins に入れたログインIDの人だけ先に準備期間を試せる（神様でもその見え方になる）
alter table public.events add column if not exists prep boolean not null default false;
alter table public.events add column if not exists prep_logins text[] not null default '{}';
revoke all on public.events from anon, authenticated;
insert into public.events (id, name) values ('yata', '八咫降臨') on conflict (id) do nothing;
-- 2026-11-30 ユーザー指示: ミニゲームは羽の上限なし・回数の制限なし（前の版で作った行も直す）
update public.events set mini_day = 0, mini_max = 0 where id = 'yata' and (mini_day = 10 and mini_max = 15);

-- ---------- ボス（難易度ごとに一人） ----------
create table if not exists public.event_bosses (
  event text not null references public.events(id) on delete cascade,
  tier text not null check (tier in ('並', '上', '極', '幻', '絶')),
  name text not null,
  costume text,                                 -- 着ている衣装（costume_catalog.id）
  first_f int not null,                         -- 初めて倒したときの羽
  again_f int not null,                         -- 2回目からの羽
  ord int not null,
  primary key (event, tier)
);
alter table public.event_bosses enable row level security;
revoke all on public.event_bosses from anon, authenticated;

-- ---------- 衣装の一覧（絵は js/costume.js で描く） ----------
create table if not exists public.costume_catalog (
  id text primary key check (id ~ '^[a-z0-9_]{1,32}$'),
  name text not null check (char_length(name) between 1 and 12),
  tier text not null default '並',
  note text not null default '',
  ord int not null default 100
);
alter table public.costume_catalog enable row level security;
revoke all on public.costume_catalog from anon, authenticated;

-- 持っている衣装と、着ている衣装
create table if not exists public.costume_own (
  id uuid primary key references public.profiles(id) on delete cascade,
  owned text[] not null default '{}',
  wear text references public.costume_catalog(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.costume_own enable row level security;
revoke all on public.costume_own from anon, authenticated;

-- ---------- ショップの品 ----------
-- kind: katana（刀id）/ title（二つ名id）/ costume（衣装id）/ coins（amount 銭）/ steel（amount 玉鋼）
create table if not exists public.event_items (
  event text not null references public.events(id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9_]{1,32}$'),
  kind text not null check (kind in ('katana', 'title', 'costume', 'coins', 'steel')),
  arg text,
  amount int not null default 1,
  price int not null check (price > 0),
  lim int,                                      -- 一人が替えられる回数（空なら何度でも）
  ready boolean not null default true,          -- false なら「準備中」で替えられない
  name text not null,
  note text not null default '',
  ord int not null default 100,
  primary key (event, id)
);
alter table public.event_items enable row level security;
revoke all on public.event_items from anon, authenticated;

-- ---------- 一人ひとりの羽と進み ----------
create table if not exists public.event_wallet (
  id uuid not null references public.profiles(id) on delete cascade,
  event text not null references public.events(id) on delete cascade,
  feathers int not null default 0 check (feathers >= 0),
  earned int not null default 0,                -- これまでに手に入れた羽の合計
  boss jsonb not null default '{}',             -- { 難易度: 倒した回数 }
  bought jsonb not null default '{}',           -- { 品id: 替えた回数 }
  mini_date date, mini_n int not null default 0, mini_best int not null default 0, mini_at timestamptz,
  win_date date, win_n int not null default 0,
  boss_at timestamptz,
  settled boolean not null default false,       -- 終わったあと羽を銭に替えたか
  updated_at timestamptz not null default now(),
  primary key (id, event)
);
alter table public.event_wallet enable row level security;
revoke all on public.event_wallet from anon, authenticated;

-- ---------- 一覧の中身（再実行で最新に） ----------
insert into public.costume_catalog (id, name, tier, note, ord) values
  ('jingasa',   '烏の陣笠',   '並', '八咫降臨　並のボス「烏の雑兵」の装束', 1),
  ('k_tengu',   '烏天狗',     '上', '八咫降臨　上のボス「烏天狗」の装束', 2),
  ('yamabushi', '黒羽の山伏', '極', '八咫降臨　極のボス「黒羽の山伏」の装束', 3),
  ('yogarasu',  '夜烏',       '幻', '八咫降臨　幻のボス「夜烏」の装束', 4),
  ('yata_kan',  '日輪の冠',   '絶', '八咫降臨　絶のボス「八咫」の装束', 5)
on conflict (id) do nothing;   -- 一覧と値段は costume.sql が最新にする

insert into public.event_bosses (event, tier, name, costume, first_f, again_f, ord) values
  ('yata', '並', '烏の雑兵',   'jingasa',   10,  5, 1),
  ('yata', '上', '烏天狗',     'k_tengu',   20, 10, 2),
  ('yata', '極', '黒羽の山伏', 'yamabushi', 40, 20, 3),
  ('yata', '幻', '夜烏',       'yogarasu',  80, 40, 4),
  ('yata', '絶', '八咫',       'yata_kan', 150, 75, 5)
on conflict (event, tier) do update set name = excluded.name, costume = excluded.costume, first_f = excluded.first_f, again_f = excluded.again_f, ord = excluded.ord;

-- イベントの二つ名: 公開前は katana に無い刀 'ev_yata' を入れて図鑑から隠していた（2026-11-29）。2026-12-04 全員に公開したので null（誰にでも見える）
insert into public.title_catalog (id, name, note, ord, katana) values
  ('ev_kourin',  '八咫降臨',   'イベント「八咫降臨」のショップで替えた', 300, null),
  ('ev_karasu',  '烏を討つ者', 'イベント「八咫降臨」のショップで替えた', 301, null),
  ('ev_nisshoku','日蝕',       'イベント「八咫降臨」のショップで替えた', 302, null)
on conflict (id) do update set name = excluded.name, note = excluded.note, ord = excluded.ord, katana = excluded.katana;

insert into public.event_items (event, id, kind, arg, amount, price, lim, ready, name, note, ord) values
  ('yata', 'katana',     'katana',  'bokuto',      1, 800, 1,    true,  '市販の木刀',    '絶の一振り。透明な鞘ごしに木刀が見える', 1),
  ('yata', 'c_jingasa',  'costume', 'jingasa',     1,  50, 1,    true,  '藍の野良着',     '並の装束', 10),
  ('yata', 'c_tengu',    'costume', 'k_tengu',     1, 100, 1,    true,  '鈍色の袴',       '上の装束', 11),
  ('yata', 'c_yamabushi','costume', 'yamabushi',   1, 200, 1,    true,  '縞の羽織袴',     '極の装束', 12),
  ('yata', 'c_yogarasu', 'costume', 'yogarasu',    1, 400, 1,    true,  '煤竹の道中合羽', '幻の装束', 13),
  ('yata', 'c_yata',     'costume', 'yata_kan',    1, 800, 1,    true,  '鉄紺の着流し',     '絶の装束', 14),
  ('yata', 't_kourin',   'title',   'ev_kourin',   1, 100, 1,    true,  '二つ名「八咫降臨」', '', 20),
  ('yata', 't_karasu',   'title',   'ev_karasu',   1, 200, 1,    true,  '二つ名「烏を討つ者」', '', 21),
  ('yata', 't_nisshoku', 'title',   'ev_nisshoku', 1, 300, 1,    true,  '二つ名「日蝕」', '', 22),
  ('yata', 'coins',      'coins',   null,        100,  10, 50,   true,  '銭 100',       '', 30),
  ('yata', 'steel',      'steel',   null,         20,  10, 30,   true,  '玉鋼 20',      '', 31)
on conflict (event, id) do update set kind = excluded.kind, arg = excluded.arg, amount = excluded.amount, price = excluded.price, lim = excluded.lim,
  ready = excluded.ready, name = excluded.name, note = excluded.note, ord = excluded.ord;

-- ---------- 中で使う処理 ----------
create or replace function public.event_live(e public.events) returns boolean
language sql stable set search_path = '' as $$
  select e.open and (e.starts_at is null or now() >= e.starts_at) and (e.ends_at is null or now() < e.ends_at);
$$;

-- 準備期間か（その人にとって）。開幕中・終わった後は準備期間ではない
create or replace function public.event_prep_for(e public.events, p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_uid is not null and not public.event_live(e) and not (e.open and e.ends_at is not null and now() >= e.ends_at)
     and ((e.prep and not public.is_god(p_uid)) or exists (select 1 from public.profiles pr where pr.id = p_uid and pr.login = any(e.prep_logins))); -- 神様は全員の準備期間でも中に入れる（一覧に入れたときだけ準備中の見え方）
$$;

-- 入ってよいか確かめて、イベントを返す（公開前は神様だけ。終わった後は羽を使えない）
create or replace function public.event_get(p_ev text) returns public.events
language plpgsql stable security definer set search_path = '' as $$
declare e public.events; me uuid := auth.uid();
begin
  if me is null then raise exception 'ログインしていません'; end if;
  select * into e from public.events where id = p_ev;
  if not found then raise exception 'そのイベントはありません'; end if;
  if public.event_prep_for(e, me) then raise exception 'イベントは準備中です（開幕まで羽をためておけます）'; end if;
  if not public.is_god(me) and not public.event_live(e) then
    if e.open and e.ends_at is not null and now() >= e.ends_at then raise exception 'イベントは終わりました'; end if;
    raise exception 'イベントはまだ開かれていません';
  end if;
  return e;
end;
$$;

-- 自分の羽の行を（なければ作って）鍵をかけて取る
create or replace function public.event_lock(p_ev text) returns public.event_wallet
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); w public.event_wallet;
begin
  insert into public.event_wallet (id, event) values (me, p_ev) on conflict (id, event) do nothing;
  select * into w from public.event_wallet where id = me and event = p_ev for update;
  return w;
end;
$$;

-- 羽を足す（1日の回数は呼ぶ側で数える）
create or replace function public.event_add(p_ev text, n int) returns int
language sql security definer set search_path = '' as $$
  update public.event_wallet set feathers = feathers + greatest(n, 0), earned = earned + greatest(n, 0), updated_at = now()
  where id = auth.uid() and event = p_ev returning feathers;
$$;

-- 終わったイベントの残りの羽を銭に替える（自分の分だけ。event_state から呼ぶ）
create or replace function public.event_settle(p_ev text) returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events; w public.event_wallet; c int;
begin
  select * into e from public.events where id = p_ev;
  if not found or not e.open or e.ends_at is null or now() < e.ends_at then return 0; end if;
  select * into w from public.event_wallet where id = me and event = p_ev for update;
  if not found or w.settled then return 0; end if;
  c := w.feathers * e.feather_coin;
  update public.event_wallet set feathers = 0, settled = true, updated_at = now() where id = me and event = p_ev;
  if c > 0 then
    insert into public.saves (id) values (me) on conflict (id) do nothing;
    update public.saves set coins = coins + c, updated_at = now() where id = me;
  end if;
  return c;
end;
$$;

-- ---------- ゲームから呼ぶ処理 ----------
-- イベントの様子。見えない人には { visible: false } だけ返す（タイトルで札を出すか決めるのに使う）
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

-- ボスを倒した。前の難易度を倒していないと挑めない
create or replace function public.event_boss(p_ev text, p_tier text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e public.events; w public.event_wallet; b public.event_bosses; prev text; k int; f int;
begin
  e := public.event_get(p_ev);
  select * into b from public.event_bosses where event = p_ev and tier = p_tier;
  if not found then raise exception 'そのボスはいません'; end if;
  w := public.event_lock(p_ev);
  select x.tier into prev from public.event_bosses x where x.event = p_ev and x.ord < b.ord order by x.ord desc limit 1;
  if prev is not null and coalesce((w.boss ->> prev)::int, 0) = 0 and not public.is_god(auth.uid()) then raise exception '先に前のボスを倒してください'; end if;
  if w.boss_at is not null and now() < w.boss_at + interval '15 seconds' and not public.is_god(auth.uid()) then raise exception '少し時間をおいてください'; end if;
  k := coalesce((w.boss ->> p_tier)::int, 0);
  f := case when k = 0 then b.first_f else b.again_f end;
  update public.event_wallet set boss = boss || jsonb_build_object(p_tier, k + 1), boss_at = now() where id = auth.uid() and event = p_ev;
  return jsonb_build_object('got', f, 'first', k = 0, 'feathers', public.event_add(p_ev, f));
end;
$$;

-- ふだんの勝ち（CPU戦・ネット対戦）。同じ端末の二人対戦は呼ばない。イベントの間と準備期間だけ。1日 win_day 回まで（0 なら上限なし）
create or replace function public.event_win(p_ev text default 'yata') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e public.events; w public.event_wallet; today date := (now() at time zone 'Asia/Tokyo')::date; n int;
begin
  select * into e from public.events where id = p_ev;
  if not found then return jsonb_build_object('got', 0); end if;
  if not public.event_prep_for(e, auth.uid()) then -- 準備期間はここで羽をためられる
    begin e := public.event_get(p_ev); exception when others then return jsonb_build_object('got', 0); end;
  end if;
  w := public.event_lock(p_ev);
  n := case when w.win_date = today then w.win_n else 0 end;
  if e.win_day > 0 and n >= e.win_day then return jsonb_build_object('got', 0); end if; -- 0 なら上限なし
  update public.event_wallet set win_date = today, win_n = n + 1 where id = auth.uid() and event = p_ev;
  return jsonb_build_object('got', e.win_feather, 'feathers', public.event_add(p_ev, e.win_feather));
end;
$$;

-- ショップで羽と品を替える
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

-- 衣装を着る（null で脱ぐ）。神様は全部持っている扱い
create or replace function public.set_costume(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'ログインしていません'; end if;
  if p_id is not null and not exists (select 1 from public.costume_catalog c where c.id = p_id) then raise exception 'その衣装はありません'; end if;
  insert into public.costume_own (id) values (me) on conflict (id) do nothing;
  if p_id is not null and not public.is_god(me) and not exists (select 1 from public.costume_own o where o.id = me and p_id = any(o.owned)) then raise exception 'その衣装は持っていません'; end if;
  update public.costume_own set wear = p_id, updated_at = now() where id = me;
  return jsonb_build_object('wear', p_id);
end;
$$;

-- 着ている衣装（対戦の相手・名乗りで見せる）
create or replace function public.costumes_of(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(o.id, o.wear), '{}') from public.costume_own o where o.id = any(p_ids) and o.wear is not null;
$$;

-- ---------- 運営（神様）だけ ----------
-- 公開・期間を決める。p_open = true で全員に開く（運営が決めたときだけ使う）
create or replace function public.god_event_set(p_ev text, p_open boolean, p_starts timestamptz default null, p_ends timestamptz default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_god(auth.uid()) then raise exception '神様だけが使えます'; end if;
  update public.events set open = p_open, starts_at = p_starts, ends_at = p_ends where id = p_ev;
  if not found then raise exception 'そのイベントはありません'; end if;
  return public.event_state(p_ev);
end;
$$;

-- 試すために自分の羽を増やす・進みを消す（神様だけ）
create or replace function public.god_event_feathers(p_ev text, p_n int, p_reset boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_god(auth.uid()) then raise exception '神様だけが使えます'; end if;
  perform public.event_lock(p_ev);
  if p_reset then update public.event_wallet set feathers = 0, earned = 0, boss = '{}', bought = '{}', mini_n = 0, win_n = 0 where id = auth.uid() and event = p_ev; end if;
  perform public.event_add(p_ev, p_n);
  return public.event_state(p_ev);
end;
$$;

-- ---------- 呼べる処理 ----------
revoke all on function public.event_prep_for(public.events, uuid) from public, anon, authenticated;
revoke all on function public.event_item_lock(public.event_items, public.event_wallet) from public, anon, authenticated;
revoke all on function public.event_live(public.events), public.event_get(text), public.event_lock(text), public.event_add(text, int), public.event_settle(text) from public, anon, authenticated;
revoke all on function public.event_state(text), public.event_mini(text, int), public.event_boss(text, text), public.event_win(text), public.event_buy(text, text),
  public.set_costume(text), public.costumes_of(uuid[]), public.god_event_set(text, boolean, timestamptz, timestamptz), public.god_event_feathers(text, int, boolean) from public, anon;
grant execute on function public.event_state(text), public.event_mini(text, int), public.event_boss(text, text), public.event_win(text), public.event_buy(text, text),
  public.set_costume(text), public.costumes_of(uuid[]), public.god_event_set(text, boolean, timestamptz, timestamptz), public.god_event_feathers(text, int, boolean) to authenticated;
