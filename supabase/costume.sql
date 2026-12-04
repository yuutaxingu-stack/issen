-- =====================================================================
-- 一閃 衣装（衣装屋）（2026-11-29）
-- 先に schema.sql・save-data.sql・profile.sql を実行してある前提です（event.sql より先でも後でも大丈夫）。
-- Supabase の「SQL Editor」にこのファイルの中身をすべて貼り付けて「Run」を押してください。
-- 何度実行しても大丈夫です。持っている衣装・着ている衣装は消えません。衣装の一覧と値段だけ最新にします。
--
--   衣装屋: 恒常の衣装を銭か玉鋼で買う（どちらで払ってもよい）。イベントの衣装は「限定」として並び、ここでは買えない
--   着替え: 持っている衣装から一つ着る（新・一閃と旧・一閃の自分の剣士。ネット対戦では相手にも見える）
--   公開: costume_config.open = false の間は神様アカウントだけ。公開は god_costume_open(true)
-- =====================================================================

create table if not exists public.costume_catalog (
  id text primary key check (id ~ '^[a-z0-9_]{1,32}$'),
  name text not null check (char_length(name) between 1 and 12),
  tier text not null default '並',
  note text not null default '',
  ord int not null default 100
);
alter table public.costume_catalog add column if not exists coin_price int;    -- 銭での値段（2026-11-30から使わない: 衣装は玉鋼だけで買う）
alter table public.costume_catalog add column if not exists steel_price int;   -- 玉鋼での値段（空なら衣装屋で売らない）
alter table public.costume_catalog add column if not exists event text;        -- イベントの限定ならイベントid
alter table public.costume_catalog enable row level security;
revoke all on public.costume_catalog from anon, authenticated;

create table if not exists public.costume_own (
  id uuid primary key references public.profiles(id) on delete cascade,
  owned text[] not null default '{}',
  wear text references public.costume_catalog(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.costume_own enable row level security;
revoke all on public.costume_own from anon, authenticated;

create table if not exists public.costume_config (
  id int primary key default 1 check (id = 1),
  open boolean not null default false           -- false の間は神様だけ
);
alter table public.costume_config enable row level security;
revoke all on public.costume_config from anon, authenticated;
insert into public.costume_config (id) values (1) on conflict (id) do nothing;

-- ---------- 一覧（再実行で最新に。絵は js/costume.js） ----------
insert into public.costume_catalog (id, name, tier, note, ord, coin_price, steel_price, event) values
  ('hachi_ai',    '藍の鉢巻',  '並', '藍に染めた鉢巻', 1, null, 30, null),
  ('hachi_shiro', '白の鉢巻',  '並', '晒しの白い鉢巻', 2, null, 30, null),
  ('hachi_kin',   '金の鉢巻',  '並', '金糸を織り込んだ鉢巻', 3, null, 30, null),
  ('hokkamuri',   '頬かむり',  '並', '豆絞りの手ぬぐい', 4, null, 30, null),
  ('sugegasa',    '菅笠',      '並', '旅の剣士の笠', 5, null, 30, null),
  ('ajirogasa',   '網代笠',    '上', '竹を編んだ雲水の笠', 11, null, 100, null),
  ('amigasa',     '深編笠',    '上', '顔を隠す虚無僧の笠', 12, null, 100, null),
  ('tasuki',      '白の襷',    '上', '袖を絞る白い襷', 13, null, 100, null),
  ('ai_haori',    '藍の羽織',  '上', '藍染めの羽織', 14, null, 100, null),
  ('hachigane',   '鉢金',      '上', '額を守る鉄の板', 15, null, 100, null),
  ('jinbaori',    '陣羽織',    '極', '緋に金の縁、背に紋', 21, null, 300, null),
  ('kitsune',     '狐の面',    '極', '祭りの夜の白狐', 22, null, 300, null),
  ('kabuto',      '兜',        '極', '金の鍬形を立てた兜', 23, null, 300, null),
  ('tengu_aka',   '天狗の面',  '極', '鼻の高い赤い面', 24, null, 300, null),
  ('oni',         '鬼の面',    '幻', '角の生えた鬼の面と赤い羽織', 31, null, 1000, null),
  ('hagoromo',    '月の羽衣',  '幻', '月を背負い、羽衣が舞う', 32, null, 1000, null),
  ('raijin',      '雷神',      '幻', '太鼓の輪を背負う', 33, null, 1000, null),
  ('ryu_haori',   '龍の羽織',  '幻', '金の鱗を織った羽織', 34, null, 1000, null),
  ('jingasa',     '藍の野良着',  '並', 'イベント「八咫降臨」で手に入る', 101, null, null, 'yata'),
  ('k_tengu',     '鈍色の袴',    '上', 'イベント「八咫降臨」で手に入る', 102, null, null, 'yata'),
  ('yamabushi',   '縞の羽織袴','極', 'イベント「八咫降臨」で手に入る', 103, null, null, 'yata'),
  ('yogarasu',    '煤竹の道中合羽',      '幻', 'イベント「八咫降臨」で手に入る', 104, null, null, 'yata'),
  ('yata_kan',    '鉄紺の着流し',  '絶', 'イベント「八咫降臨」で手に入る', 105, null, null, 'yata')
on conflict (id) do update set name = excluded.name, tier = excluded.tier, note = excluded.note, ord = excluded.ord,
  coin_price = excluded.coin_price, steel_price = excluded.steel_price, event = excluded.event;

-- ---------- ゲームから呼ぶ処理 ----------
-- 衣装屋の様子。見えない人（公開前の神様以外）には { visible: false, wear } だけ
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

-- 買う。p_pay = 'steel'（銭では買えない）
create or replace function public.buy_costume(p_id text, p_pay text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c public.costume_catalog; s public.saves; price int; op boolean;
begin
  if me is null then raise exception 'ログインしていません'; end if;
  select x.open into op from public.costume_config x where x.id = 1;
  if not coalesce(op, false) and not public.is_god(me) then raise exception '衣装屋はまだ開いていません'; end if;
  select * into c from public.costume_catalog where id = p_id;
  if not found then raise exception 'その衣装はありません'; end if;
  if c.event is not null or c.steel_price is null then raise exception 'その衣装は衣装屋では買えません'; end if;
  if p_pay = 'coins' then raise exception '衣装は玉鋼で買います'; end if;
  if p_pay <> 'steel' then raise exception '払い方が違います'; end if;
  insert into public.costume_own (id) values (me) on conflict (id) do nothing;
  if exists (select 1 from public.costume_own o where o.id = me and p_id = any(o.owned)) then raise exception 'その衣装はもう持っています'; end if;
  s := public.save_lock();
  price := case when p_pay = 'coins' then c.coin_price else c.steel_price end;
  if p_pay = 'coins' and s.coins < price then raise exception '銭が足りません'; end if;
  if p_pay = 'steel' and s.steel < price then raise exception '玉鋼が足りません'; end if;
  if p_pay = 'coins' then update public.saves set coins = coins - price, updated_at = now() where id = me;
  else update public.saves set steel = steel - price, updated_at = now() where id = me; end if;
  update public.costume_own set owned = (select coalesce(array_agg(distinct v), '{}') from unnest(owned || array[p_id]) v), updated_at = now() where id = me;
  return jsonb_build_object('ok', true, 'name', c.name, 'state', public.costume_state());
end;
$$;

-- 着る（null で脱ぐ）。神様は全部持っている扱い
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

-- 着ている衣装（対戦の相手に見せる）
create or replace function public.costumes_of(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(o.id, o.wear), '{}') from public.costume_own o where o.id = any(p_ids) and o.wear is not null;
$$;

-- 衣装屋を全員に開く・閉じる（運営が決めたときだけ）
create or replace function public.god_costume_open(p_open boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_god(auth.uid()) then raise exception '神様だけが使えます'; end if;
  update public.costume_config set open = p_open where id = 1;
  return public.costume_state();
end;
$$;

revoke all on function public.costume_state(), public.buy_costume(text, text), public.set_costume(text), public.costumes_of(uuid[]), public.god_costume_open(boolean) from public, anon;
grant execute on function public.costume_state(), public.buy_costume(text, text), public.set_costume(text), public.costumes_of(uuid[]), public.god_costume_open(boolean) to authenticated;
