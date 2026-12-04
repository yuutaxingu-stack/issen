-- 2026-12-04 八咫降臨の衣装5着を和服に描き直したので、名前を合わせる（差分だけ）
update public.costume_catalog set name = '藍の野良着' where id = 'jingasa';
update public.costume_catalog set name = '鈍色の袴' where id = 'k_tengu';
update public.costume_catalog set name = '柿渋の道中着' where id = 'yamabushi';
update public.costume_catalog set name = '深緑の十徳' where id = 'yogarasu';
update public.costume_catalog set name = '鉄紺の着流し' where id = 'yata_kan';
update public.event_items set name = '藍の野良着' where event = 'yata' and arg = 'jingasa' and kind = 'costume';
update public.event_items set name = '鈍色の袴' where event = 'yata' and arg = 'k_tengu' and kind = 'costume';
update public.event_items set name = '柿渋の道中着' where event = 'yata' and arg = 'yamabushi' and kind = 'costume';
update public.event_items set name = '深緑の十徳' where event = 'yata' and arg = 'yogarasu' and kind = 'costume';
update public.event_items set name = '鉄紺の着流し' where event = 'yata' and arg = 'yata_kan' and kind = 'costume';
select id, name, tier from public.costume_catalog where event = 'yata' order by ord;
