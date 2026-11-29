#!/bin/sh
# 手元の PostgreSQL 16 で costume.sql（衣装屋）を試す。
# 使い方: sh tests/event-db-test.sh（KEEP=1 で終わってもデータベースを止めない）
set -e
cd "$(dirname "$0")/.."
D=${PGTEST_DIR:-/var/tmp/issen-pgtest-cos}; BIN=${PGBIN:-/usr/lib/postgresql/16/bin}
RUN=""; [ "$(id -u)" = 0 ] && RUN="su postgres -c"
[ -f "$D/data/postmaster.pid" ] && $RUN "$BIN/pg_ctl -D $D/data -m fast stop" >/dev/null 2>&1 || true
rm -rf "$D"; mkdir -p "$D"; [ -n "$RUN" ] && chown postgres "$D"
$RUN "$BIN/initdb -D $D/data -A trust -E UTF8 --locale=C.UTF-8" >/dev/null
$RUN "$BIN/pg_ctl -D $D/data -o '-k $D -p 5497 -c listen_addresses=' -l $D/log -w start" >/dev/null
[ -z "$KEEP" ] && trap '$RUN "$BIN/pg_ctl -D $D/data -m fast stop" >/dev/null' EXIT
Q="psql -h $D -p 5497 -U postgres -v ON_ERROR_STOP=1 -q"
$Q -f tests/supabase-stub.sql
for f in schema save-data ranking profile event costume; do $Q -f supabase/$f.sql; done
$Q -f tests/costume-db-test.sql
SNAP="select * from public.costume_own order by id; select * from public.costume_config"
$Q -Atc "$SNAP" > "$D/before.txt"
echo '--- SQLをもう一度実行（アップデートのまね）'
for f in schema save-data ranking profile event costume; do $Q -f supabase/$f.sql; done
$Q -Atc "$SNAP" > "$D/after.txt"
if cmp -s "$D/before.txt" "$D/after.txt"; then echo 'OK もう一度実行しても持ち物・着ている衣装・公開は変わらない'; else echo 'NG 変わった'; diff "$D/before.txt" "$D/after.txt"; exit 1; fi
