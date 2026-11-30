-- team-drop.sql の後、ふつうの試合で戦闘力が動くか（tests/team-drop-db-test.sh から）
\set ON_ERROR_STOP 1
do $$
declare a uuid := '00000000-0000-0000-0000-000000000002'; b uuid := '00000000-0000-0000-0000-000000000003'; mid uuid; n0 int; n1 int;
  rep jsonb := '{"h":[],"s":[2,1]}';
begin
  select count(*) into n0 from public.rating_log;
  insert into public.matches (p0, p1, seed) values (a, b, 7) returning id into mid;
  perform set_config('request.jwt.claim.sub', a::text, false); perform public.report_result(mid, rep);
  perform set_config('request.jwt.claim.sub', b::text, false); perform public.report_result(mid, rep);
  select count(*) into n1 from public.rating_log;
  if (select status from public.matches where id = mid) <> 'done' then raise exception 'NG 試合が終わらない'; end if;
  if n1 <= n0 then raise exception 'NG 戦闘力が動かない % → %', n0, n1; end if;
end $$;
