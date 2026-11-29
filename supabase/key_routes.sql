-- HARES RUN : bibliothèque des trajets par clé d'accès.
-- À coller une fois dans Supabase → SQL Editor → New query → Run.
--
-- Les trajets enregistrés avec une clé sont visibles par toutes les personnes
-- qui ont saisi cette clé, sur tous leurs appareils. L'appli envoie la clé
-- dans l'en-tête HTTP « x-hares-key » ; la base n'en garde que l'empreinte
-- SHA-256 et ne rend, ne modifie et ne supprime que les trajets de cette
-- empreinte. Sans la clé, la table est invisible.

create extension if not exists pgcrypto with schema extensions;

-- empreinte de la clé envoyée avec la requête ('' si aucune)
create or replace function public.request_key_hash() returns text
language sql stable
set search_path = ''
as $$
  select encode(
    extensions.digest(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-hares-key', ''), 'sha256'),
    'hex')
$$;

create table if not exists public.key_routes (
  id          uuid primary key default gen_random_uuid(),
  key_hash    text not null default public.request_key_hash(),
  name        text not null default 'Trajet',
  distance    real not null default 0,          -- mètres
  gain        real,                             -- dénivelé positif, mètres
  loop        boolean not null default false,
  points      jsonb not null default '[]',      -- [{lat, lng, label}]
  path        text not null default '',         -- tracé, polyligne encodée
  source      text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists key_routes_key_updated on public.key_routes (key_hash, updated_at desc);

alter table public.key_routes enable row level security;

drop policy if exists "key_routes_select" on public.key_routes;
drop policy if exists "key_routes_insert" on public.key_routes;
drop policy if exists "key_routes_update" on public.key_routes;
drop policy if exists "key_routes_delete" on public.key_routes;

-- la clé vide ('' → e3b0c442…) ne donne accès à rien
create policy "key_routes_select" on public.key_routes for select to anon, authenticated
  using (key_hash = public.request_key_hash() and key_hash <> encode(extensions.digest('', 'sha256'), 'hex'));
create policy "key_routes_insert" on public.key_routes for insert to anon, authenticated
  with check (key_hash = public.request_key_hash() and key_hash <> encode(extensions.digest('', 'sha256'), 'hex'));
create policy "key_routes_update" on public.key_routes for update to anon, authenticated
  using (key_hash = public.request_key_hash()) with check (key_hash = public.request_key_hash());
create policy "key_routes_delete" on public.key_routes for delete to anon, authenticated
  using (key_hash = public.request_key_hash());

grant select, insert, update, delete on public.key_routes to anon, authenticated;
