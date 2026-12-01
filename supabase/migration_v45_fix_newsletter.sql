-- V45 · Reparación de suscripción al newsletter
-- Ejecutar UNA VEZ desde Supabase Dashboard > SQL Editor.
-- Es idempotente: se puede volver a ejecutar sin duplicar suscriptores ni romper datos existentes.

begin;

-- Asegura que la tabla base exista y tenga la estructura mínima esperada.
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text,
  source text not null default 'website',
  status text not null default 'active',
  consent_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.newsletter_subscribers add column if not exists name text;
alter table public.newsletter_subscribers add column if not exists source text not null default 'website';
alter table public.newsletter_subscribers add column if not exists status text not null default 'active';
alter table public.newsletter_subscribers add column if not exists consent_at timestamptz not null default now();
alter table public.newsletter_subscribers add column if not exists unsubscribed_at timestamptz;
alter table public.newsletter_subscribers add column if not exists created_at timestamptz not null default now();
alter table public.newsletter_subscribers add column if not exists updated_at timestamptz not null default now();

-- Mantiene RLS activa. La web pública NO recibe acceso directo a la tabla.
alter table public.newsletter_subscribers enable row level security;

-- RPC pública y acotada: solo permite alta/reactivación de un email.
create or replace function public.subscribe_to_newsletter(
  p_email text,
  p_name text default '',
  p_source text default 'website'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_email text := lower(trim(p_email));
begin
  if v_email is null or v_email = '' or v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
    raise exception using errcode = '22023', message = 'Email inválido';
  end if;

  insert into public.newsletter_subscribers(
    email, name, source, status, consent_at, unsubscribed_at
  ) values (
    v_email,
    nullif(trim(coalesce(p_name,'')),''),
    coalesce(nullif(trim(coalesce(p_source,'')),''),'website'),
    'active',
    now(),
    null
  )
  on conflict (email) do update set
    name = coalesce(excluded.name, public.newsletter_subscribers.name),
    source = excluded.source,
    status = 'active',
    consent_at = now(),
    unsubscribed_at = null,
    updated_at = now()
  returning id into v_id;

  return v_id;
end;
$$;

-- RPC pública y acotada: solo permite dar de baja el email conocido por el visitante.
create or replace function public.unsubscribe_from_newsletter(p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.newsletter_subscribers
  set status = 'unsubscribed', unsubscribed_at = now(), updated_at = now()
  where email = lower(trim(p_email)) and status <> 'unsubscribed';

  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

-- Cierra privilegios por defecto y abre únicamente la ejecución de estas dos RPC.
revoke all on function public.subscribe_to_newsletter(text,text,text) from public, anon, authenticated;
revoke all on function public.unsubscribe_from_newsletter(text) from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant execute on function public.subscribe_to_newsletter(text,text,text) to anon, authenticated;
grant execute on function public.unsubscribe_from_newsletter(text) to anon, authenticated;

commit;

-- Fuerza a PostgREST/Data API a reconocer inmediatamente las funciones reparadas.
notify pgrst, 'reload schema';

-- Diagnóstico: ambas filas deben devolver has_function = true.
select
  'subscribe_to_newsletter(text,text,text)' as rpc,
  to_regprocedure('public.subscribe_to_newsletter(text,text,text)') is not null as has_function
union all
select
  'unsubscribe_from_newsletter(text)',
  to_regprocedure('public.unsubscribe_from_newsletter(text)') is not null;
