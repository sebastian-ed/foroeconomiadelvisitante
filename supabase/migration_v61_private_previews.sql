begin;
-- ================================================================
-- MIGRACIÓN V61 · Vistas privadas de publicaciones para aprobación
-- Ejecutar una sola vez en Supabase > SQL Editor.
--
-- Objetivo:
-- - Los borradores siguen ocultos para anon.
-- - Un tercero puede ver SOLO una publicación mediante un link secreto.
-- - El link es de solo lectura, expira y puede revocarse.
-- - El token se guarda únicamente como SHA-256; no queda en texto plano.
-- ================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.post_preview_links (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  last_accessed_at timestamptz,
  access_count integer not null default 0
);

create index if not exists post_preview_links_post_idx
  on public.post_preview_links(post_id, expires_at desc);
create index if not exists post_preview_links_token_idx
  on public.post_preview_links(token_hash);

alter table public.post_preview_links enable row level security;

-- Nadie lee/escribe esta tabla directamente desde el navegador.
-- Todo pasa por funciones acotadas SECURITY DEFINER.
revoke all on table public.post_preview_links from public, anon, authenticated;

create or replace function public.create_post_preview_link(
  p_post_id uuid,
  p_expires_hours integer default 168
)
returns table(token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = pg_catalog, extensions, public, pg_temp
as $$
declare
  v_role text;
  v_owner uuid;
  v_token text;
  v_expiry timestamptz;
  v_hours integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select cp.role into v_role
  from public.cms_profiles as cp
  where cp.user_id = auth.uid();

  select p.created_by into v_owner
  from public.posts as p
  where p.id = p_post_id
  for update;

  if not found then
    raise exception 'Post not found';
  end if;

  if not coalesce(
    v_role in ('admin','editor')
    or (v_role = 'author' and v_owner = auth.uid()), false
  ) then
    raise exception 'Not authorized';
  end if;

  -- Entre 1 hora y 30 días. El panel usa 7 días por defecto.
  v_hours := greatest(1, least(coalesce(p_expires_hours,168),720));
  v_expiry := now() + make_interval(hours => v_hours);
  v_token := encode(gen_random_bytes(32), 'hex');

  -- Un único enlace activo por publicación: generar uno nuevo invalida el anterior.
  update public.post_preview_links as l
     set revoked_at = now()
   where l.post_id = p_post_id
     and l.revoked_at is null
     and l.expires_at > now();

  insert into public.post_preview_links(post_id, token_hash, expires_at, created_by)
  values (
    p_post_id,
    encode(digest(v_token, 'sha256'), 'hex'),
    v_expiry,
    auth.uid()
  );

  return query select v_token, v_expiry;
end;
$$;

create or replace function public.revoke_post_preview_links(p_post_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, extensions, public, pg_temp
as $$
declare
  v_role text;
  v_owner uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select cp.role into v_role
  from public.cms_profiles as cp
  where cp.user_id = auth.uid();

  select p.created_by into v_owner
  from public.posts as p
  where p.id = p_post_id
  for update;

  if not found then
    raise exception 'Post not found';
  end if;

  if not coalesce(
    v_role in ('admin','editor')
    or (v_role = 'author' and v_owner = auth.uid()), false
  ) then
    raise exception 'Not authorized';
  end if;

  update public.post_preview_links as l
     set revoked_at = coalesce(l.revoked_at, now())
   where l.post_id = p_post_id
     and l.revoked_at is null;

  return true;
end;
$$;

create or replace function public.get_post_preview(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, extensions, public, pg_temp
as $$
declare
  v_hash text;
  v_link_id uuid;
  v_post_id uuid;
  v_result jsonb;
begin
  if p_token is null or length(trim(p_token)) < 32 or length(p_token) > 200 then
    return null;
  end if;

  v_hash := encode(digest(trim(p_token), 'sha256'), 'hex');

  select l.id, l.post_id
    into v_link_id, v_post_id
  from public.post_preview_links as l
  where l.token_hash = v_hash
    and l.revoked_at is null
    and l.expires_at > now()
  limit 1
  for update;

  if v_link_id is null then
    return null;
  end if;

  select to_jsonb(p) - 'created_by' - 'updated_by'
    into v_result
  from public.posts p
  where p.id = v_post_id;

  if v_result is null then
    return null;
  end if;

  update public.post_preview_links as l
     set last_accessed_at = now(),
         access_count = l.access_count + 1
   where l.id = v_link_id;

  return v_result;
end;
$$;

revoke all on function public.create_post_preview_link(uuid,integer) from public, anon, authenticated;
revoke all on function public.revoke_post_preview_links(uuid) from public, anon, authenticated;
revoke all on function public.get_post_preview(text) from public, anon, authenticated;

grant execute on function public.create_post_preview_link(uuid,integer) to authenticated;
grant execute on function public.revoke_post_preview_links(uuid) to authenticated;
grant execute on function public.get_post_preview(text) to anon, authenticated;

-- Usar el esquema real de pgcrypto (puede variar según la instalación).
do $$
declare v_schema text;
begin
  select n.nspname into strict v_schema from pg_catalog.pg_extension e
  join pg_catalog.pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pgcrypto';
  execute format('alter function public.create_post_preview_link(uuid, integer) set search_path = pg_catalog, %I, pg_temp', v_schema);
  execute format('alter function public.get_post_preview(text) set search_path = pg_catalog, %I, pg_temp', v_schema);
end $$;
alter function public.revoke_post_preview_links(uuid) set search_path = pg_catalog, pg_temp;

notify pgrst, 'reload schema';
commit;
