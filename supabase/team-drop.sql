-- =====================================================================
-- 一閃 団体戦をなくす（2026-11-30 ユーザー決定。いつか遊びたくなったら作り直す）
-- 団体戦の部屋・メンバー・並び・誘い・合言葉の表と、団体戦の処理をすべて消す。
-- 団体戦で戦った試合そのもの（matches の行）は、ふつうの試合の記録として残る（部屋とのつながりだけ外す）。
-- 寄合に残っている団体戦の募集も消す。何度実行しても同じ結果になる。消したものは戻せない。
-- =====================================================================

-- 非公開チャンネルの守りから団体戦の分を外す
drop policy if exists "issen 団体戦: 読む" on realtime.messages;
drop policy if exists "issen 団体戦: 送る" on realtime.messages;

-- 試合の終わりで部屋を進める処理を外す
drop trigger if exists matches_team on public.matches;

-- 戦闘力の処理: 「団体戦の試合は数えない」条件をはずして付け直す（room_id 列を消すため）
do $$ begin
  if exists (select 1 from pg_trigger where tgname = 'matches_rating' and tgrelid = 'public.matches'::regclass) then
    drop trigger matches_rating on public.matches;
    create trigger matches_rating after update of status on public.matches
      for each row execute function public.rating_apply();
  end if;
end $$;

-- 寄合の団体戦の募集を消す
do $$ begin
  if to_regclass('public.chat_messages') is not null then
    delete from public.chat_messages where kind = 'team';
  end if;
end $$;

-- 試合と部屋のつながりを外す
alter table public.matches drop column if exists room_id;

-- 団体戦の処理（team_ で始まる関数）を消す
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'team\_%' loop
    execute 'drop function if exists ' || f.sig || ' cascade';
  end loop;
end $$;

-- 団体戦の表を消す
drop table if exists public.team_invites cascade;
drop table if exists public.team_lineups cascade;
drop table if exists public.team_members cascade;
drop table if exists public.team_room_pass cascade;
drop table if exists public.team_rooms cascade;
