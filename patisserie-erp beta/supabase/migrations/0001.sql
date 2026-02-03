-- Pâtisserie V0 schema (no auth, no RLS) - re-runnable
create extension if not exists pgcrypto;

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  item_type text not null check (item_type in ('MP','PF')),
  uom_base text not null check (uom_base in ('g','ml','u')),
  created_at timestamptz not null default now()
);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  output_item_id uuid not null references public.items(id) on delete cascade,
  yield_qty numeric not null default 1,
  yield_uom text not null default 'u' check (yield_uom in ('u')),
  created_at timestamptz not null default now(),
  unique(output_item_id)
);

create table if not exists public.recipe_components (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  qty numeric not null,
  uom text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory (
  item_id uuid primary key references public.items(id) on delete cascade,
  qty_base numeric not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.event_lines (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  output_item_id uuid not null references public.items(id) on delete cascade,
  qty numeric not null,
  created_at timestamptz not null default now()
);

create or replace view public.v_recipes_full as
select
  r.id as recipe_id,
  r.name as recipe_name,
  i.name as output_name,
  r.yield_qty,
  rc.id as component_id,
  mi.name as component_name,
  rc.qty,
  rc.uom
from public.recipes r
join public.items i on i.id = r.output_item_id
left join public.recipe_components rc on rc.recipe_id = r.id
left join public.items mi on mi.id = rc.item_id;

-- Explicitly no RLS
alter table public.items disable row level security;
alter table public.recipes disable row level security;
alter table public.recipe_components disable row level security;
alter table public.inventory disable row level security;
alter table public.events disable row level security;
alter table public.event_lines disable row level security;
