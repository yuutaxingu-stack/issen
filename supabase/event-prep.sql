-- 八咫降臨の準備期間（羽だけためられる。入口は見えるが入れない）
-- event.sql 全体のあとに実行する。まずは carise だけに見せる。
-- 全員を準備期間にするとき: update public.events set prep = true where id = 'yata';
-- 開幕するとき: update public.events set prep = false, open = true, starts_at = now() where id = 'yata';（ends_at も入れる）
update public.events set prep_logins = '{carise}' where id = 'yata';
