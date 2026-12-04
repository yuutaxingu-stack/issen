-- event-open.sql（八咫降臨を全員に公開）を確かめる（tests/event-open-test.sh から実行）
\set ON_ERROR_STOP 1
insert into auth.users values ('11111111-1111-1111-1111-111111111111', '{"login":"aaa","name":"甲"}');
create function pg_temp.as_(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create function pg_temp.ok(c boolean, m text) returns text language plpgsql as $$ begin if not c then raise exception 'NG %', m; end if; return 'OK ' || m; end $$;
-- 本番と同じく準備期間にしてから公開する
update public.events set prep = true where id = 'yata';
select pg_temp.as_('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((public.event_state('yata') ->> 'prep')::boolean, '公開前は準備中');
select pg_temp.ok(not exists (select 1 from jsonb_array_elements(public.costume_state() -> 'list') x where x ->> 'event' = 'yata'), '公開前は衣装屋にイベントの衣装が出ない');
\i supabase/event-open.sql
\i supabase/event-open.sql
select pg_temp.as_('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((public.event_state('yata') ->> 'visible')::boolean and not coalesce((public.event_state('yata') ->> 'prep')::boolean, false), 'ふつうの人に見えて中に入れる');
select pg_temp.ok((public.event_state('yata') -> 'ev' ->> 'live')::boolean, '開催中');
select pg_temp.ok((select count(*) from jsonb_array_elements(public.costume_state() -> 'list') x where x ->> 'event' = 'yata') = 5, '衣装屋の限定に5着が出る');
select pg_temp.ok(public.katana_shown('bokuto'), '市販の木刀が刀帳・図鑑に出る');
select pg_temp.ok(public.katana_shown((select katana from public.title_catalog where id = 'ev_kourin')), 'イベントの二つ名が図鑑に出る');
select pg_temp.ok((select note from public.event_items where id = 'katana') like '%透明な鞘%', '一振りの説明');
select pg_temp.ok((select in_gacha from public.katana_catalog where id = 'bokuto') = false, '木刀はガチャに入らない');
