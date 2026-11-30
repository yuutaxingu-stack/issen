#!/bin/sh
# 手元の PostgreSQL 16 で team-drop.sql（団体戦をなくす）を試す。
set -e
cd "$(dirname "$0")/.."
D=${PGTEST_DIR:-/var/tmp/issen-pgtest-tdrop}; BIN=${PGBIN:-/usr/lib/postgresql/16/bin}
RUN=""; [ "$(id -u)" = 0 ] && RUN="su postgres -c"
[ -d "$D/data" ] && $RUN "$BIN/pg_ctl -D $D/data -m fast stop" >/dev/null 2>&1 || true
rm -rf "$D"; mkdir -p "$D"; [ -n "$RUN" ] && chown postgres "$D"
$RUN "$BIN/initdb -D $D/data -A trust -E UTF8 --locale=C.UTF-8" >/dev/null
$RUN "$BIN/pg_ctl -D $D/data -o '-k $D -p 5497 -c listen_addresses=' -l $D/log -w start" >/dev/null
trap '$RUN "$BIN/pg_ctl -D $D/data -m fast stop" >/dev/null' EXIT
Q="psql -h $D -p 5497 -U postgres -v ON_ERROR_STOP=1 -q"
$Q -f tests/supabase-stub.sql
$Q -f supabase/schema.sql
$Q -f supabase/save-data.sql
$Q -f supabase/ranking.sql
$Q -f supabase/chat.sql
$Q -f tests/team-old.sql
$Q -c "insert into auth.users select ('00000000-0000-0000-0000-00000000000' || i)::uuid, jsonb_build_object('login', 'user' || i, 'name', '人' || i) from generate_series(1, 3) i" >/dev/null
M0=$($Q -Atc "select count(*) from public.matches")
R0=$($Q -Atc "select count(*) from public.matches where room_id is not null")
echo "試合 $M0（団体戦 $R0）"
$Q -f supabase/team-drop.sql
$Q -f supabase/team-drop.sql
M1=$($Q -Atc "select count(*) from public.matches")
[ "$M0" = "$M1" ] && echo 'OK 試合の記録は残る' || { echo "NG 試合 $M0 → $M1"; exit 1; }
[ "$($Q -Atc "select count(*) from pg_proc where proname like 'team\_%'")" = 0 ] && echo 'OK 団体戦の処理なし' || { echo NG proc; exit 1; }
[ "$($Q -Atc "select count(*) from pg_tables where tablename like 'team\_%'")" = 0 ] && echo 'OK 団体戦の表なし' || { echo NG table; exit 1; }
[ "$($Q -Atc "select count(*) from public.chat_messages where kind='team'")" = 0 ] && echo 'OK 寄合の募集なし' || { echo NG chat; exit 1; }
$Q -Atc "select pg_get_triggerdef(oid) from pg_trigger where tgname='matches_rating'" | grep -q 'room_id' && { echo NG trigger; exit 1; } || echo 'OK 戦闘力の処理は残る'
# 戦闘力がまだ動くか: 新しい試合を終わらせる
$Q -f tests/team-drop-after.sql
echo 'OK 団体戦を消した後も、ふつうの試合で戦闘力が動く'
