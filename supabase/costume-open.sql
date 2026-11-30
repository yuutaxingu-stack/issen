-- 衣装屋を全員に開く（2026-11-30）。costume.sql（玉鋼だけ・イベントの品を一覧に出さない）を実行した後に流す。
-- 閉じるときは open = false に。八咫降臨の衣装は costume_state が神様と持っている人にしか返さない
update public.costume_config set open = true where id = 1;
select open as "衣装屋を公開した" from public.costume_config where id = 1;
