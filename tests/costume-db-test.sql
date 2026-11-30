-- costume.sql を手元の PostgreSQL で確かめる（tests/costume-db-test.sh から実行）
\set ON_ERROR_STOP 1
insert into auth.users values
  ('11111111-1111-1111-1111-111111111111', '{"login":"aaa","name":"甲"}'),
  ('99999999-9999-9999-9999-999999999999', '{"login":"kami","name":"神様"}');
insert into public.god_accounts (id) values ('99999999-9999-9999-9999-999999999999');
insert into public.saves (id, coins, steel) values ('11111111-1111-1111-1111-111111111111', 1300, 120);
create function pg_temp.as_(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create function pg_temp.expect_err(q text, pat text) returns text language plpgsql as $$
begin execute q; raise exception 'NG 断られるはずが通った: %', q;
exception when others then
  if sqlerrm like 'NG %' then raise; end if;
  if sqlerrm !~ pat then raise exception 'NG 違う理由で断られた: % / %', q, sqlerrm; end if;
  return 'OK 断られた: ' || sqlerrm;
end $$;
create function pg_temp.ok(c boolean, m text) returns text language plpgsql as $$ begin if not c then raise exception 'NG %', m; end if; return 'OK ' || m; end $$;

\echo '--- 公開前: ふつうの人には衣装屋が見えない'
select pg_temp.as_('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((public.costume_state() ->> 'visible')::boolean = false, '公開前は見えない');
select pg_temp.expect_err($$select public.buy_costume('hachi_ai', 'coins')$$, 'まだ開いて');
select pg_temp.expect_err($$select public.god_costume_open(true)$$, '神様だけ');
\echo '--- 神様は見えて、全部着られる'
select pg_temp.as_('99999999-9999-9999-9999-999999999999');
select pg_temp.ok((public.costume_state() ->> 'visible')::boolean and jsonb_array_length(public.costume_state() -> 'owned') = 23, '神様は23着ぜんぶ');
select public.set_costume('oni');
select pg_temp.ok(public.costumes_of(array['99999999-9999-9999-9999-999999999999'::uuid]) ->> '99999999-9999-9999-9999-999999999999' = 'oni', '神様は鬼の面を着た');
select public.god_costume_open(true);
\echo '--- 公開後'
select pg_temp.as_('11111111-1111-1111-1111-111111111111');
select pg_temp.ok(not exists (select 1 from jsonb_array_elements(public.costume_state() -> 'list') e where e ->> 'event' is not null), 'イベントの品は衣装屋の一覧に出ない');
select pg_temp.ok(jsonb_array_length(public.costume_state() -> 'list') = 18, '衣装屋は18着');
select pg_temp.expect_err($$select public.buy_costume('hachi_ai', 'coins')$$, '玉鋼で買います');
select pg_temp.ok((public.buy_costume('hachi_ai', 'steel') -> 'state' ->> 'steel')::int = 90, '藍の鉢巻を玉鋼30で');
select pg_temp.ok((public.costume_state() ->> 'coins')::int = 1300, '銭は減らない');
select pg_temp.expect_err($$select public.buy_costume('hachi_ai', 'steel')$$, 'もう持って');
select pg_temp.expect_err($$select public.buy_costume('ajirogasa', 'steel')$$, '玉鋼が足りません');

select pg_temp.expect_err($$select public.buy_costume('yata_kan', 'coins')$$, '衣装屋では買えません');
select pg_temp.expect_err($$select public.buy_costume('sugegasa', 'gold')$$, '払い方');
select pg_temp.expect_err($$select public.set_costume('kabuto')$$, '持っていません');
select public.set_costume('hachi_ai');
select pg_temp.ok((public.costume_state() ->> 'wear') = 'hachi_ai', '藍の鉢巻を着た');
select public.set_costume(null);
select pg_temp.ok((public.costume_state() ->> 'wear') is null, '脱いだ');
