-- match-kind.sql（ランク／カジュアルと再戦）を手元の PostgreSQL で確かめる（tests/match-kind-db-test.sh から実行）
\set ON_ERROR_STOP 1
insert into auth.users values
  ('11111111-1111-1111-1111-111111111111', '{"login":"aaa","name":"甲"}'),
  ('22222222-2222-2222-2222-222222222222', '{"login":"bbb","name":"乙"}');
insert into public.friendships (a, b, requester, status) values
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'accepted');

-- 甲が招待し乙が受けて、二人とも同じ結果を報告する
create function pg_temp.as_(u uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', u::text, true) $$;
create function pg_temp.finish(mid uuid, s0 int, s1 int) returns text language plpgsql as $$
declare rep jsonb := jsonb_build_object('h', '[]'::jsonb, 's', jsonb_build_array(s0, s1)); m public.matches;
begin
  select * into m from public.matches where id = mid;
  perform pg_temp.as_(m.p0); perform public.report_result(mid, rep);
  perform pg_temp.as_(m.p1); return public.report_result(mid, rep);
end $$;
create function pg_temp.invite(kind text) returns uuid language plpgsql as $$
declare inv uuid; begin
  delete from public.invites;
  perform pg_temp.as_('11111111-1111-1111-1111-111111111111');
  inv := case when kind is null then public.send_invite('22222222-2222-2222-2222-222222222222') else public.send_invite('22222222-2222-2222-2222-222222222222', 'issen', kind) end;
  perform pg_temp.as_('22222222-2222-2222-2222-222222222222');
  return public.respond_invite(inv, true);
end $$;
-- 二人が再戦を押す。返るのは次の試合
create function pg_temp.re(mid uuid) returns uuid language plpgsql as $$
declare a uuid; b uuid; begin
  perform pg_temp.as_('11111111-1111-1111-1111-111111111111'); a := public.rematch(mid);
  if a is not null then raise exception 'NG 片方だけで再戦が始まった'; end if;
  perform pg_temp.as_('22222222-2222-2222-2222-222222222222'); b := public.rematch(mid);
  if b is null then raise exception 'NG 二人押しても始まらない'; end if;
  perform pg_temp.as_('11111111-1111-1111-1111-111111111111'); a := public.rematch(mid);
  if a <> b then raise exception 'NG 二人に別の試合が返った'; end if;
  return b;
end $$;

do $$ declare m0 uuid; m1 uuid; m2 uuid; m3 uuid; k text; n int; begin
  -- 種類を省いた招待（今までのゲーム）はランク
  m0 := pg_temp.invite(null);
  select kind into k from public.matches where id = m0; if k <> 'rank' then raise exception 'NG 省いたらランクのはず'; end if;
  begin perform pg_temp.as_('11111111-1111-1111-1111-111111111111'); perform public.rematch(m0); raise exception 'NG 決着前に再戦できた';
  exception when raise_exception then if sqlerrm not like '%決着のあと%' then raise; end if; end;
  perform pg_temp.finish(m0, 2, 0);
  select count(*) into n from public.rating_log where match_id = m0; if n <> 2 then raise exception 'NG ランクが数えられない'; end if;
  m1 := pg_temp.re(m0); perform pg_temp.finish(m1, 2, 1);
  m2 := pg_temp.re(m1); perform pg_temp.finish(m2, 0, 2);
  if (select chain from public.matches where id = m2) <> 2 or (select kind from public.matches where id = m2) <> 'rank' then raise exception 'NG 再戦の数か種類がおかしい'; end if;
  begin perform pg_temp.as_('11111111-1111-1111-1111-111111111111'); perform public.rematch(m2); raise exception 'NG ランクで3回目の再戦ができた';
  exception when raise_exception then if sqlerrm not like '%2回まで%' then raise; end if; end;
  select count(*) into n from public.rating_log where match_id in (m0, m1, m2); if n <> 6 then raise exception 'NG ランクの再戦が数えられない %', n; end if;
  raise notice 'OK ランク: 再戦は2回まで、毎試合戦闘力に数える';

  -- カジュアル: 戦闘力は動かず、何度でも再戦
  m0 := pg_temp.invite('casual'); perform pg_temp.finish(m0, 2, 0);
  for i in 1..4 loop m1 := pg_temp.re(m0); perform pg_temp.finish(m1, 0, 2); m0 := m1; end loop;
  if (select chain from public.matches where id = m0) <> 4 or (select kind from public.matches where id = m0) <> 'casual' then raise exception 'NG カジュアルの再戦'; end if;
  select count(*) into n from public.rating_log r join public.matches m on m.id = r.match_id where m.kind = 'casual';
  if n <> 0 then raise exception 'NG カジュアルが戦闘力に数えられた'; end if;
  perform pg_temp.as_('11111111-1111-1111-1111-111111111111');
  if public.match_rating(m0) is not null then raise exception 'NG カジュアルに戦闘力の変化が出る'; end if;
  raise notice 'OK カジュアル: 戦闘力は動かず、4回再戦できた';

  -- 当事者でない人・知らない種類
  begin perform pg_temp.as_('33333333-3333-3333-3333-333333333333'); perform public.rematch(m0); raise exception 'NG 他人が再戦できた';
  exception when raise_exception then if sqlerrm not like '%その試合はありません%' then raise; end if; end;
  begin perform pg_temp.as_('11111111-1111-1111-1111-111111111111'); perform public.send_invite('22222222-2222-2222-2222-222222222222', 'issen', 'free'); raise exception 'NG';
  exception when raise_exception then if sqlerrm not like '%種類はありません%' then raise; end if; end;
  -- 時間が経った試合は再戦できない
  update public.matches set ended_at = now() - interval '10 minutes' where id = m0;
  begin perform pg_temp.as_('11111111-1111-1111-1111-111111111111'); perform public.rematch(m0); raise exception 'NG 古い試合で再戦できた';
  exception when raise_exception then if sqlerrm not like '%時間が経った%' then raise; end if; end;
  raise notice 'OK 他人・知らない種類・古い試合は断る';
end $$;
