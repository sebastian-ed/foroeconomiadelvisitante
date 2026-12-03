-- V58 · Biblioteca reutilizable de autores
-- Ejecutar una sola vez en Supabase > SQL Editor sobre el proyecto existente.
-- No modifica ni elimina publicaciones actuales.

create table if not exists public.author_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_key text not null unique,
  role text not null default '',
  bio_html text not null default '',
  photo_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.author_profiles enable row level security;

drop policy if exists "Public read author profiles" on public.author_profiles;
create policy "Public read author profiles"
on public.author_profiles for select to anon,authenticated
using (true);

drop policy if exists "Authenticated manage author profiles" on public.author_profiles;
create policy "Authenticated manage author profiles"
on public.author_profiles for all to authenticated
using (true) with check (true);

drop trigger if exists trg_author_profiles_updated on public.author_profiles;
create trigger trg_author_profiles_updated
before update on public.author_profiles
for each row execute function public.set_updated_at();

create index if not exists author_profiles_name_idx on public.author_profiles(name);
