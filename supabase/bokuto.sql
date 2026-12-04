-- 2026-12-04 市販の木刀（八咫降臨のショップの絶）。本番に足りない差分だけ
-- 箱 ev1 は公開前（open=false）: 刀帳・図鑑では神様と手に入れた人にだけ見える。ガチャにも鍛える一覧にも入らない
insert into public.gacha_boxes (id, ord, mei, pick, z_new, z_old, open) values
  ('ev1', 3, '八咫降臨', null, 0.3, 0.1, false)
on conflict (id) do update set ord = excluded.ord, mei = excluded.mei, pick = excluded.pick;

insert into public.katana_catalog (id, tier, box, in_gacha) values ('bokuto', '絶', 'ev1', false)
on conflict (id) do update set tier = excluded.tier, box = excluded.box, in_gacha = false;

-- ショップの「限定の一振り」を市販の木刀に（羽 800・一度だけ）
update public.event_items set arg = 'bokuto', ready = true, name = '市販の木刀', note = '絶の一振り。透明な鞘ごしに木刀が見える'
where event = 'yata' and id = 'katana';

select id, tier, box, in_gacha from public.katana_catalog where id = 'bokuto';
