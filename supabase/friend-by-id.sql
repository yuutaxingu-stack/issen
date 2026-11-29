-- 一閃: 番付の「全員」から、その人へフレンド申請できるようにする（2026-11-29）
-- Supabase の SQL Editor に全部貼り付けて Run。何度実行しても大丈夫です。
-- 中身は supabase/schema.sql の send_friend_request_id と同じです。
--   * 相手のフレンドコードは見せず、中でいつものフレンド申請（send_friend_request）を使う
--   * フレンド100人まで・申請中30人まで・神様はすぐ承認など、今までの決まりはそのまま

create or replace function public.send_friend_request_id(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'ログインしていません'; end if;
  select code into c from public.profiles where id = p_id;
  if c is null then raise exception 'その人は見つかりません'; end if;
  return public.send_friend_request(c);
end;
$$;

revoke execute on function public.send_friend_request_id(uuid) from public, anon;
grant execute on function public.send_friend_request_id(uuid) to authenticated;
