-- 八咫降臨の準備期間（羽だけためられる。入口は見えるが入れない）
-- event.sql 全体のあとに実行する。まずは carise だけに見せる。
-- 全員を準備期間にするとき: update public.events set prep = true where id = 'yata';
-- 開幕するとき: update public.events set prep = false, open = true, starts_at = now() where id = 'yata';（ends_at も入れる）
-- 2026-11-30 ユーザー指示: ふだんの勝ちの羽は1日の上限なし
alter table public.events alter column win_day set default 0;
update public.events set win_day = 0 where id = 'yata';
update public.events set prep_logins = '{carise}' where id = 'yata';
-- 確かめ: carise が見つかれば1行出る（出なければログインIDが違う）
select login, name from public.profiles where login = any((select prep_logins from public.events where id = 'yata'));
