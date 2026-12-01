-- =====================================================================
-- 一閃 ランクマッチ／カジュアルマッチと再戦（2026-12-01）
-- ・招待するときに「ランク」（戦闘力が動く）か「カジュアル」（動かない）を選ぶ
-- ・決着のあと、二人とも「再戦」を押せば同じ相手ともう一戦。ランクは2回まで、カジュアルは何度でも
-- ・同じ相手と戦闘力に数えるのは1日5戦まで（ranking.sql のまま）
-- schema.sql・action-online.sql・ranking.sql のあとに実行する。何度実行しても大丈夫。
-- （schema.sql や action-online.sql をあとで実行し直したら、これももう一度実行する）
-- =====================================================================
alter table public.invites add column if not exists kind text not null default 'rank';
alter table public.matches add column if not exists kind text not null default 'rank';
alter table public.matches add column if not exists rematch_of uuid references public.matches(id) on delete set null;
alter table public.matches add column if not exists chain int not null default 0;     -- 何回目の再戦か（はじめの試合は0）
alter table public.matches add column if not exists re0 boolean not null default false; -- 朱が再戦を押した
alter table public.matches add column if not exists re1 boolean not null default false; -- 藍が再戦を押した
alter table public.invites drop constraint if exists invites_kind_check;
alter table public.invites add constraint invites_kind_check check (kind in ('rank', 'casual'));
alter table public.matches drop constraint if exists matches_kind_check;
alter table public.matches add constraint matches_kind_check check (kind in ('rank', 'casual'));
create unique index if not exists matches_rematch_of on public.matches (rematch_of) where rematch_of is not null;

-- 招待を送る（p_kind を省けばランク）
drop function if exists public.send_invite(uuid);
drop function if exists public.send_invite(uuid, text);
create or replace function public.send_invite(p_to uuid, p_game text default 'issen', p_kind text default 'rank') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  cfg public.app_config;
  inv uuid;
begin
  if me is null then raise exception 'ログインしていません'; end if;
  if p_game is null or p_game not in ('issen', 'action') then raise exception 'その遊び方はありません'; end if;
  if p_kind is null or p_kind not in ('rank', 'casual') then raise exception 'その対戦の種類はありません'; end if;
  select * into cfg from public.app_config where id = 1;
  if cfg.invites_paused then raise exception '今はオンライン対戦を休止しています'; end if;
  if not exists (select 1 from public.friendships where a = least(me, p_to) and b = greatest(me, p_to) and status = 'accepted') then
    raise exception 'フレンドにだけ招待できます';
  end if;
  if public.in_match(me) then raise exception 'あなたは試合中です'; end if;
  if public.in_match(p_to) then raise exception '相手は試合中です'; end if;
  if exists (select 1 from public.invites where from_id = me and created_at > now() - interval '5 seconds') then
    raise exception '少し待ってからもう一度招待してください';
  end if;
  update public.invites set status = 'expired' where status = 'pending' and expires_at < now() and (from_id = me or to_id = me);
  update public.invites set status = 'cancelled' where status = 'pending' and from_id = me;
  insert into public.invites (from_id, to_id, expires_at, game, kind)
    values (me, p_to, now() + make_interval(secs => cfg.invite_seconds), p_game, p_kind)
    returning id into inv;
  return inv;
end;
$$;

-- 招待に答える。承認したら、招待と同じ遊び方・種類の試合を作る
create or replace function public.respond_invite(p_id uuid, p_accept boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  inv public.invites;
  mid uuid;
begin
  if me is null then raise exception 'ログインしていません'; end if;
  select * into inv from public.invites where id = p_id and to_id = me for update;
  if not found or inv.status <> 'pending' then raise exception 'この招待はもう使えません'; end if;
  if inv.expires_at < now() then
    update public.invites set status = 'expired' where id = p_id;
    raise exception '招待の期限が切れています';
  end if;
  if not p_accept then
    update public.invites set status = 'declined' where id = p_id;
    return null;
  end if;
  if public.in_match(me) or public.in_match(inv.from_id) then raise exception 'どちらかが試合中です'; end if;
  insert into public.matches (p0, p1, seed, game, kind)
    values (inv.from_id, me, floor(random() * 2147483647)::int, coalesce(inv.game, 'issen'), coalesce(inv.kind, 'rank'))
    returning id into mid;
  update public.invites set status = 'accepted', match_id = mid where id = p_id;
  update public.invites set status = 'cancelled'
    where status = 'pending' and id <> p_id and (to_id in (me, inv.from_id) or from_id in (me, inv.from_id));
  return mid;
end;
$$;

-- 再戦を申し込む。二人とも押したら次の試合を作り、その id を返す（片方だけならまだ null）。
-- 二人が同時に押しても、次の試合は1つだけ（rematch_of が同じ試合は作れない）
create or replace function public.rematch(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  m public.matches;
  nid uuid;
begin
  if me is null then raise exception 'ログインしていません'; end if;
  select * into m from public.matches where id = p_id and me in (p0, p1) for update;
  if not found then raise exception 'その試合はありません'; end if;
  select id into nid from public.matches where rematch_of = p_id;
  if nid is not null then return nid; end if;
  if (to_jsonb(m) ->> 'room_id') is not null then raise exception '団体戦では再戦できません'; end if;
  if m.status not in ('done', 'void') then raise exception '再戦できるのは決着のあとです'; end if;
  if m.kind = 'rank' and m.chain >= 2 then raise exception 'ランクマッチの再戦は2回までです'; end if;
  if coalesce(m.ended_at, now()) < now() - interval '5 minutes' then raise exception '時間が経ったので再戦できません'; end if;
  if me = m.p0 then m.re0 := true; else m.re1 := true; end if;
  update public.matches set re0 = m.re0, re1 = m.re1 where id = p_id;
  if not (m.re0 and m.re1) then return null; end if;
  if public.in_match(m.p0) or public.in_match(m.p1) then raise exception 'どちらかが試合中です'; end if;
  insert into public.matches (p0, p1, seed, game, kind, rematch_of, chain)
    values (m.p0, m.p1, floor(random() * 2147483647)::int, m.game, m.kind, p_id, m.chain + 1)
    returning id into nid;
  return nid;
end;
$$;

revoke execute on function public.send_invite(uuid, text, text), public.respond_invite(uuid, boolean), public.rematch(uuid) from public, anon;
grant execute on function public.send_invite(uuid, text, text), public.respond_invite(uuid, boolean), public.rematch(uuid) to authenticated;

-- 戦闘力: カジュアルマッチは数えない（ranking.sql の rating_apply に1行足したもの）
create or replace function public.rating_apply() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  cfg public.rating_config;
  s jsonb; s0 numeric; s1 numeric;
  w uuid; l uuid;
  rw public.ratings; rl public.ratings;
  e numeric; mult numeric; gain int; loss int; n int; ok boolean;
  today_start timestamptz;
  g text := coalesce(to_jsonb(new) ->> 'game', 'issen');   -- どちらの一閃の試合か（action-online.sql）
begin
  if new.status <> 'done' or old.status = 'done' then return new; end if;
  if (to_jsonb(new) ->> 'room_id') is not null then return new; end if;   -- 団体戦の試合は数えない（team.sql）
  if coalesce(to_jsonb(new) ->> 'kind', 'rank') = 'casual' then return new; end if;   -- カジュアルマッチは数えない（match-kind.sql）
  if exists (select 1 from public.rating_log where match_id = new.id) then return new; end if;
  s := new.result -> 's';
  if jsonb_typeof(s) <> 'array' or jsonb_array_length(s) <> 2
     or jsonb_typeof(s -> 0) <> 'number' or jsonb_typeof(s -> 1) <> 'number' then return new; end if;
  s0 := (s ->> 0)::numeric; s1 := (s ->> 1)::numeric;
  if s0 = s1 then return new; end if;                       -- 勝ち負けがない試合は数えない
  if s0 > s1 then w := new.p0; l := new.p1; else w := new.p1; l := new.p0; end if;
  if g not in ('issen', 'action') then return new; end if;

  select * into cfg from public.rating_config where id = 1;
  insert into public.ratings (id, game, rating, peak) values (w, g, cfg.start_rating, cfg.start_rating), (l, g, cfg.start_rating, cfg.start_rating)
    on conflict (id, game) do nothing;
  -- いつも同じ順で鍵をかける（同時に2つの試合が確定しても固まらない）
  perform 1 from public.ratings where id in (w, l) and game = g order by id for update;
  select * into rw from public.ratings where id = w and game = g;
  select * into rl from public.ratings where id = l and game = g;

  -- 同じ二人の今日（日本時間）の試合数
  today_start := (date_trunc('day', now() at time zone 'Asia/Tokyo')) at time zone 'Asia/Tokyo';
  select count(*) into n from public.rating_log x          -- 1試合に2行あるので、勝った側の行だけ数える
    where x.won and x.counted and x.created_at >= today_start and x.game = g
      and ((x.user_id = w and x.opp_id = l) or (x.user_id = l and x.opp_id = w));
  ok := n < cfg.pair_per_day;

  if ok then
    e := 1 / (1 + power(10::numeric, (rl.rating - rw.rating) / cfg.scale));   -- 勝った側の期待勝率
    mult := least(1 + cfg.streak_step * rw.streak, cfg.streak_max);
    gain := greatest(1, round(cfg.k * (1 - e) * mult))::int;
    loss := greatest(1, round(cfg.k * (1 - e)))::int;                        -- 負けた側の期待勝率 = 1 − e
    loss := least(loss, greatest(rl.rating - cfg.floor_rating, 0));
  else
    gain := 0; loss := 0;
  end if;

  insert into public.rating_log (match_id, user_id, opp_id, won, before, after, delta, streak, counted, game) values
    (new.id, w, l, true,  rw.rating, rw.rating + gain, gain,  case when ok then rw.streak + 1 else rw.streak end, ok, g),
    (new.id, l, w, false, rl.rating, rl.rating - loss, -loss, case when ok then 0 else rl.streak end, ok, g);

  update public.ratings set
    rating = rating + gain, peak = greatest(peak, rating + gain), wins = wins + 1,
    streak = case when ok then streak + 1 else streak end,
    best_streak = greatest(best_streak, case when ok then streak + 1 else streak end),
    updated_at = now()
  where id = w and game = g;
  update public.ratings set
    rating = rating - loss, losses = losses + 1,
    streak = case when ok then 0 else streak end,
    updated_at = now()
  where id = l and game = g;
  return new;
exception when others then
  -- 戦闘力の計算で何か起きても、試合の結果の記録は止めない
  raise warning '戦闘力を計算できませんでした: %', sqlerrm;
  return new;
end;
$$;
drop trigger if exists matches_rating on public.matches;
create trigger matches_rating after update of status on public.matches
  for each row execute function public.rating_apply();

