-- 八咫降臨: 全員を準備期間にする（2026-12-01 ユーザー指示「みんなに出そう」）
-- 札は全員に見えるが中には入れない。勝つたびに羽がたまる（1日の上限なし）。神様はこれまでどおり中に入れる。
-- event.sql 全体と event-prep.sql のあとに実行する。何度実行しても同じ。
update public.events set prep = true, prep_logins = '{}' where id = 'yata';
-- 確かめ: prep が true、open が false なら準備期間
select id, prep, open, starts_at, win_day from public.events where id = 'yata';
