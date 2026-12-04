-- event.sql を手元の PostgreSQL で確かめる（tests/event-db-test.sh から実行）
\set ON_ERROR_STOP 1
insert into auth.users values
  ('11111111-1111-1111-1111-111111111111', '{"login":"aaa","name":"甲"}'),
  ('99999999-9999-9999-9999-999999999999', '{"login":"kami","name":"神様"}');
insert into public.god_accounts (id) values ('99999999-9999-9999-9999-999999999999');
create function pg_temp.as_(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create function pg_temp.expect_err(q text, pat text) returns text language plpgsql as $$
begin execute q; raise exception 'NG 断られるはずが通った: %', q;
exception when others then
  if sqlerrm like 'NG %' then raise; end if;
  if sqlerrm !~ pat then raise exception 'NG 違う理由で断られた: % / %', q, sqlerrm; end if;
  return 'OK 断られた: ' || sqlerrm;
end $$;
create function pg_temp.ok(c boolean, m text) returns text language plpgsql as $$ begin if not c then raise exception 'NG %', m; end if; return 'OK ' || m; end $$;

\echo '--- 公開前: ふつうの人には見えず、何もできない'
select pg_temp.as_('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((public.event_state('yata') ->> 'visible')::boolean = false, '公開前は見えない');
select pg_temp.expect_err($$select public.event_mini('yata', 50)$$, 'まだ開かれて');
select pg_temp.expect_err($$select public.event_boss('yata', '並')$$, 'まだ開かれて');
select pg_temp.expect_err($$select public.event_buy('yata', 'coins')$$, 'まだ開かれて');
select pg_temp.expect_err($$select public.god_event_set('yata', true)$$, '神様だけ');
select pg_temp.ok((public.event_win('yata') ->> 'got')::int = 0, 'ふだんの勝ちでも羽は出ない');

\echo '--- 準備期間（まず試す人だけ）: 入口は見えるが入れない。勝ちで羽がたまる。品の中身は見せない'
update public.events set prep_logins = '{aaa,kami}' where id = 'yata';
select pg_temp.ok((public.event_state('yata') ->> 'prep')::boolean and (public.event_state('yata') ->> 'visible')::boolean, '試す人には準備中として見える');
select pg_temp.ok(not (public.event_state('yata') ?| array['items', 'bosses', 'costumes', 'ev']), '準備中は品・ボス・衣装の一覧を返さない');
select pg_temp.ok((public.event_win('yata') ->> 'got')::int = 1, '準備中でも勝てば羽が1枚');
select pg_temp.ok((public.event_state('yata') ->> 'feathers')::int = 1, '羽がたまっている');
select pg_temp.expect_err($$select public.event_mini('yata', 50)$$, '準備中');
select pg_temp.expect_err($$select public.event_boss('yata', '並')$$, '準備中');
select pg_temp.expect_err($$select public.event_buy('yata', 'coins')$$, '準備中');
select pg_temp.as_('99999999-9999-9999-9999-999999999999');
select pg_temp.ok((public.event_state('yata') ->> 'prep')::boolean, '試す人に入れた神様も準備中の見え方になる');
update public.events set prep_logins = '{}' where id = 'yata';
select pg_temp.ok(not coalesce((public.event_state('yata') ->> 'prep')::boolean, false), '試す人から外せば神様はふだんどおり');
select pg_temp.as_('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((public.event_state('yata') ->> 'visible')::boolean = false, '試す人から外れたふつうの人には見えない');
update public.events set prep = true where id = 'yata';
select pg_temp.ok((public.event_state('yata') ->> 'prep')::boolean, 'prep = true で全員が準備中');
select pg_temp.as_('99999999-9999-9999-9999-999999999999');
select pg_temp.ok(not coalesce((public.event_state('yata') ->> 'prep')::boolean, false) and (public.event_state('yata') ->> 'items') is not null, '全員の準備期間でも神様は中に入れる');
select pg_temp.as_('11111111-1111-1111-1111-111111111111');
update public.events set prep = false where id = 'yata';
update public.event_wallet set feathers = 0, earned = 0, win_n = 0, win_date = null where id = '11111111-1111-1111-1111-111111111111';

\echo '--- 神様は公開前でも遊べる'
select pg_temp.as_('99999999-9999-9999-9999-999999999999');
select pg_temp.ok((public.event_state('yata') ->> 'visible')::boolean, '神様には見える');
select pg_temp.ok((public.event_mini('yata', 0) ->> 'got')::int = 3, 'ミニゲーム 0点で3羽');
select pg_temp.ok((public.event_mini('yata', 900) ->> 'got')::int = 21, 'ミニゲーム 上限なし（900点で21羽）');
select pg_temp.ok((public.event_boss('yata', '絶') ->> 'got')::int = 150, '神様は順番を飛ばして絶に挑める');
select pg_temp.ok((public.event_boss('yata', '絶') ->> 'got')::int = 75, '2回目は半分');
select pg_temp.expect_err($$select public.event_buy('yata', 'c_yata')$$, '羽が足りません');
select public.god_event_feathers('yata', 1000);
select pg_temp.ok((public.event_buy('yata', 'c_yata') -> 'state' ->> 'feathers')::int = 24 + 225 + 1000 - 800, '神様も羽を払って衣装を替える');
select pg_temp.expect_err($$select public.event_buy('yata', 'c_yata')$$, 'もう替えられません');
select public.set_costume('yata_kan');
select pg_temp.ok((select wear from public.costume_own where id = '99999999-9999-9999-9999-999999999999') = 'yata_kan', '神様は全部の衣装を着られる');
select public.god_event_feathers('yata', 800);
\echo '--- アンロック: 衣装は着ているボスを倒すと、限定の一振りは全部のボスを倒すと'
select pg_temp.expect_err($$select public.event_buy('yata', 'c_yogarasu')$$, 'まだ替えられません');
select pg_temp.expect_err($$select public.event_buy('yata', 'katana')$$, 'まだ替えられません');
select pg_temp.ok((select x ->> 'lock' = 'all' and x ->> 'name' is null and x ->> 'arg' is null from jsonb_array_elements(public.event_state('yata') -> 'items') x where x ->> 'id' = 'katana'), '一振りは全部倒すまで名前も姿も出さない');
select pg_temp.ok((select x ->> 'lock' = '幻' and x ->> 'name' is not null from jsonb_array_elements(public.event_state('yata') -> 'items') x where x ->> 'id' = 'c_yogarasu'), '衣装は倒すボスの難易度を返す');
select pg_temp.ok((select x ->> 'lock' is null from jsonb_array_elements(public.event_state('yata') -> 'items') x where x ->> 'id' = 'c_yata'), '倒した絶の衣装は替えられる');
select pg_temp.ok((select x ->> 'lock' is null from jsonb_array_elements(public.event_state('yata') -> 'items') x where x ->> 'id' = 'coins'), '銭は鍵なし');
select public.event_boss('yata', t) from unnest(array['並', '上', '極']) t;
select pg_temp.expect_err($$select public.event_buy('yata', 'katana')$$, 'まだ替えられません');
select public.event_boss('yata', '幻');
select pg_temp.ok((select x ->> 'lock' is null and x ->> 'name' = '市販の木刀' from jsonb_array_elements(public.event_state('yata') -> 'items') x where x ->> 'id' = 'katana'), '全部倒すと一振りが現れる');
select public.event_buy('yata', 'katana');
select pg_temp.ok((select (owned ->> 'bokuto')::int from public.saves where id = '99999999-9999-9999-9999-999999999999') = 2, 'ショップで市販の木刀を替えると刀が増える（神様はもとから全部持っているので2）');
select pg_temp.expect_err($$select public.event_buy('yata', 'katana')$$, 'もう替えられません');

\echo '--- 公開する'
select public.god_event_set('yata', true, now() - interval '1 hour', now() + interval '7 days');
select pg_temp.as_('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((public.event_state('yata') ->> 'visible')::boolean, '公開後は見える');
select pg_temp.expect_err($$select public.event_boss('yata', '上')$$, '前のボス');
select pg_temp.ok((public.event_boss('yata', '並') ->> 'got')::int = 10, '並を倒して10羽');
select pg_temp.expect_err($$select public.event_boss('yata', '上')$$, '時間をおいて');
update public.event_wallet set boss_at = null;
select pg_temp.ok((public.event_boss('yata', '上') ->> 'got')::int = 20, '上に挑めるようになった');
select pg_temp.ok((public.event_mini('yata', 200) ->> 'got')::int = 7, 'ミニゲーム 200点で7羽');
select pg_temp.expect_err($$select public.event_mini('yata', 40)$$, '時間をおいて');
update public.event_wallet set mini_at = null, mini_n = 10, mini_date = (now() at time zone 'Asia/Tokyo')::date where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.ok((public.event_mini('yata', 99) ->> 'got')::int = 4, '回数の制限なし（11回目も羽が出る）');
update public.events set mini_day = 10, mini_max = 15 where id = 'yata';
update public.event_wallet set mini_at = null, mini_n = 10, mini_date = (now() at time zone 'Asia/Tokyo')::date where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.ok((public.event_mini('yata', 99) ->> 'got')::int = 0, '数を入れれば1日の回数制限が戻る');
update public.event_wallet set mini_at = null, mini_n = 0 where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.ok((public.event_mini('yata', 900) ->> 'got')::int = 15, '数を入れれば上限が戻る');
update public.events set mini_day = 0, mini_max = 0 where id = 'yata';
select pg_temp.ok((public.event_win('yata') ->> 'got')::int = 1, 'ふだんの勝ちで1羽');
select pg_temp.ok((public.event_state('yata') ->> 'feathers')::int = 57, '羽は 10+20+7+4+15+1 = 57');
update public.event_wallet set win_n = 500 where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.ok((public.event_win('yata') ->> 'got')::int = 1, 'ふだんの勝ちは1日の上限なし（500回目でも1羽）');
update public.events set win_day = 30 where id = 'yata';
select pg_temp.ok((public.event_win('yata') ->> 'got')::int = 0, '数を入れれば1日の上限が戻る');
update public.events set win_day = 0 where id = 'yata';
update public.event_wallet set feathers = feathers - 1, earned = earned - 1, win_n = 1 where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.expect_err($$select public.event_buy('yata', 'c_tengu')$$, '羽が足りません');
select pg_temp.expect_err($$select public.set_costume('jingasa')$$, '持っていません');
update public.event_wallet set feathers = 400 where id = '11111111-1111-1111-1111-111111111111';
select pg_temp.ok((public.event_buy('yata', 'c_jingasa') -> 'state' ->> 'feathers')::int = 350, '陣笠を50羽で替えた');
select public.set_costume('jingasa');
select pg_temp.ok(public.costumes_of(array['11111111-1111-1111-1111-111111111111'::uuid]) ->> '11111111-1111-1111-1111-111111111111' = 'jingasa', '着ている衣装が相手から見える');
select public.event_buy('yata', 't_karasu');
select pg_temp.ok((select 'ev_karasu' = any(titles) from public.profile_ext where id = '11111111-1111-1111-1111-111111111111'), '二つ名が入った');
select public.event_buy('yata', 'coins'); select public.event_buy('yata', 'steel');
select pg_temp.ok((select coins = 100 and steel = 20 from public.saves where id = '11111111-1111-1111-1111-111111111111'), '銭と玉鋼が入った');
select pg_temp.ok((public.event_state('yata') ->> 'feathers')::int = 130, '羽は 350-200-10-10 = 130');

\echo '--- 終わったら、残りの羽は銭に替わる'
update public.events set ends_at = now() - interval '1 minute';
select pg_temp.ok((public.event_state('yata') ->> 'paid')::int = 1300, '130羽 → 1300銭');
select pg_temp.ok((select coins from public.saves where id = '11111111-1111-1111-1111-111111111111') = 1400, '銭が増えた');
select pg_temp.ok((public.event_state('yata') ->> 'paid')::int = 0, '二度は替わらない');
select pg_temp.expect_err($$select public.event_mini('yata', 10)$$, '終わりました');

\echo '--- 図鑑: イベントの二つ名は全員公開（2026-12-04）なので、持っていない人にも出る'
insert into auth.users values ('22222222-2222-2222-2222-222222222222', '{"login":"bbb","name":"乙"}');
select pg_temp.as_('22222222-2222-2222-2222-222222222222');
select pg_temp.ok(exists (select 1 from jsonb_array_elements(public.zukan() -> 'titles') j where j ->> 'id' like 'ev_%'), '持っていない人の図鑑にも出る');
select pg_temp.as_('11111111-1111-1111-1111-111111111111');
select pg_temp.ok(exists (select 1 from jsonb_array_elements(public.zukan() -> 'titles') j where j ->> 'id' = 'ev_karasu'), '手に入れた人の図鑑には出る');
