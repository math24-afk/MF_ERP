-- Dummy seed for V0

insert into public.items (sku, name, item_type, uom_base)
values
  ('MP-FARINE','Farine T55','MP','g'),
  ('MP-SUCRE','Sucre','MP','g'),
  ('MP-BEURRE','Beurre','MP','g'),
  ('MP-OEUF','Oeufs','MP','u'),
  ('MP-CHOC','Chocolat','MP','g'),
  ('MP-CITRON','Citrons','MP','u'),
  ('MP-LAIT','Lait','MP','ml'),
  ('PF-COOKIE','Cookies','PF','u'),
  ('PF-CAKE-CITRON','Cake au citron','PF','u'),
  ('PF-CAKE-MARBRE','Cake marbré','PF','u')
on conflict (sku) do nothing;

insert into public.inventory (item_id, qty_base)
select id, 0 from public.items
on conflict (item_id) do nothing;

-- Starting stock (adjust in UI)
update public.inventory set qty_base = 2000 where item_id = (select id from public.items where sku='MP-FARINE');
update public.inventory set qty_base = 1200 where item_id = (select id from public.items where sku='MP-SUCRE');
update public.inventory set qty_base = 800 where item_id = (select id from public.items where sku='MP-BEURRE');
update public.inventory set qty_base = 12 where item_id = (select id from public.items where sku='MP-OEUF');
update public.inventory set qty_base = 600 where item_id = (select id from public.items where sku='MP-CHOC');
update public.inventory set qty_base = 2000 where item_id = (select id from public.items where sku='MP-LAIT');
update public.inventory set qty_base = 4 where item_id = (select id from public.items where sku='MP-CITRON');
update public.inventory set qty_base = 2 where item_id = (select id from public.items where sku='PF-COOKIE'); -- already baked

insert into public.recipes (code, name, output_item_id, yield_qty, yield_uom)
values
  ('cookie','Cookies', (select id from public.items where sku='PF-COOKIE'), 10, 'u'),
  ('cake-citron','Cake au citron', (select id from public.items where sku='PF-CAKE-CITRON'), 10, 'u'),
  ('cake-marbre','Cake marbré', (select id from public.items where sku='PF-CAKE-MARBRE'), 10, 'u')
on conflict (code) do nothing;

-- Cookies batch for 10 u
insert into public.recipe_components (recipe_id, item_id, qty, uom)
select r.id, i.id, x.qty, x.uom
from (values
  ('cookie','MP-FARINE',500,'g'),
  ('cookie','MP-SUCRE',200,'g'),
  ('cookie','MP-BEURRE',200,'g'),
  ('cookie','MP-OEUF',2,'u'),
  ('cookie','MP-CHOC',200,'g')
) as x(code, sku, qty, uom)
join public.recipes r on r.code = x.code
join public.items i on i.sku = x.sku
on conflict do nothing;

-- Cake citron batch for 10 u
insert into public.recipe_components (recipe_id, item_id, qty, uom)
select r.id, i.id, x.qty, x.uom
from (values
  ('cake-citron','MP-FARINE',400,'g'),
  ('cake-citron','MP-SUCRE',200,'g'),
  ('cake-citron','MP-BEURRE',250,'g'),
  ('cake-citron','MP-OEUF',4,'u'),
  ('cake-citron','MP-CITRON',3,'u'),
  ('cake-citron','MP-LAIT',200,'ml')
) as x(code, sku, qty, uom)
join public.recipes r on r.code = x.code
join public.items i on i.sku = x.sku
on conflict do nothing;

-- Cake marbré batch for 10 u
insert into public.recipe_components (recipe_id, item_id, qty, uom)
select r.id, i.id, x.qty, x.uom
from (values
  ('cake-marbre','MP-FARINE',450,'g'),
  ('cake-marbre','MP-SUCRE',220,'g'),
  ('cake-marbre','MP-BEURRE',250,'g'),
  ('cake-marbre','MP-OEUF',4,'u'),
  ('cake-marbre','MP-LAIT',250,'ml'),
  ('cake-marbre','MP-CHOC',150,'g')
) as x(code, sku, qty, uom)
join public.recipes r on r.code = x.code
join public.items i on i.sku = x.sku
on conflict do nothing;

-- Default event in 10 days
insert into public.events (title, event_date)
values ('Évènement démo', now() + interval '10 days')
on conflict do nothing;

-- Demand: 10 cookies, 10 cake citron, 10 cake marbré
insert into public.event_lines (event_id, output_item_id, qty)
select e.id, i.id, x.qty
from (values
  ('PF-COOKIE',10),
  ('PF-CAKE-CITRON',10),
  ('PF-CAKE-MARBRE',10)
) as x(sku, qty)
join public.events e on e.title = 'Évènement démo'
join public.items i on i.sku = x.sku;
