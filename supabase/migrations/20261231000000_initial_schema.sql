-- Public room metadata only. Signaling payloads, media, ICE, chat, and private keys
-- must never be stored in this table.
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  title text,
  created_at timestamptz not null default now(),
  constraint rooms_room_code_format check (
    length(room_code) between 4 and 64
    and room_code ~ '^[A-Za-z0-9]+(-[A-Za-z0-9]+)*
  ),
  constraint rooms_title_length check (title is null or length(title) <= 120)
);

alter table public.rooms enable row level security;

-- No direct table access for browser clients. A narrowly-scoped RPC below
-- returns only the row created by the caller, without exposing a room directory.
revoke all on table public.rooms from anon, authenticated, public;

create or replace function public.create_room_metadata(
  p_room_code text,
  p_title text default null
)
returns table (
  id uuid,
  room_code text,
  title text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_code text;
  normalized_title text;
begin
  normalized_code := regexp_replace(trim(p_room_code), '[[:space:]]+', '', 'g');
  normalized_title := nullif(trim(coalesce(p_title, '')), '');

  if normalized_code is null
     or length(normalized_code) < 4
     or length(normalized_code) > 64
     or normalized_code !~ '^[A-Za-z0-9]+(-[A-Za-z0-9]+)* then
    raise exception 'Invalid room code' using errcode = '22023';
  end if;

  if normalized_title is not null and length(normalized_title) > 120 then
    raise exception 'Room title is too long' using errcode = '22023';
  end if;

  return query
    insert into public.rooms as r (room_code, title)
    values (normalized_code, normalized_title)
    returning r.id, r.room_code, r.title, r.created_at;
end;
$$;

revoke all on function public.create_room_metadata(text, text) from public;
grant execute on function public.create_room_metadata(text, text) to anon, authenticated;

  ),
  constraint rooms_title_length check (title is null or length(title) <= 120)
);

alter table public.rooms enable row level security;

-- No direct table access for browser clients. A narrowly-scoped RPC below
-- returns only the row created by the caller, without exposing a room directory.
revoke all on table public.rooms from anon, authenticated, public;

create or replace function public.create_room_metadata(
  p_room_code text,
  p_title text default null
)
returns table (
  id uuid,
  room_code text,
  title text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_code text;
  normalized_title text;
begin
  normalized_code := upper(regexp_replace(trim(p_room_code), '[[:space:]]+', '', 'g'));
  normalized_title := nullif(trim(coalesce(p_title, '')), '');

  if normalized_code is null
     or length(normalized_code) < 4
     or length(normalized_code) > 64
     or normalized_code !~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' then
    raise exception 'Invalid room code' using errcode = '22023';
  end if;

  if normalized_title is not null and length(normalized_title) > 120 then
    raise exception 'Room title is too long' using errcode = '22023';
  end if;

  return query
    insert into public.rooms as r (room_code, title)
    values (normalized_code, normalized_title)
    returning r.id, r.room_code, r.title, r.created_at;
end;
$$;

revoke all on function public.create_room_metadata(text, text) from public;
grant execute on function public.create_room_metadata(text, text) to anon, authenticated;
 then
    raise exception 'Invalid room code' using errcode = '22023';
  end if;

  if normalized_title is not null and length(normalized_title) > 120 then
    raise exception 'Room title is too long' using errcode = '22023';
  end if;

  return query
    insert into public.rooms as r (room_code, title)
    values (normalized_code, normalized_title)
    returning r.id, r.room_code, r.title, r.created_at;
end;
$$;

revoke all on function public.create_room_metadata(text, text) from public;
grant execute on function public.create_room_metadata(text, text) to anon, authenticated;

  ),
  constraint rooms_title_length check (title is null or length(title) <= 120)
);

alter table public.rooms enable row level security;

-- No direct table access for browser clients. A narrowly-scoped RPC below
-- returns only the row created by the caller, without exposing a room directory.
revoke all on table public.rooms from anon, authenticated, public;

create or replace function public.create_room_metadata(
  p_room_code text,
  p_title text default null
)
returns table (
  id uuid,
  room_code text,
  title text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_code text;
  normalized_title text;
begin
  normalized_code := upper(regexp_replace(trim(p_room_code), '[[:space:]]+', '', 'g'));
  normalized_title := nullif(trim(coalesce(p_title, '')), '');

  if normalized_code is null
     or length(normalized_code) < 4
     or length(normalized_code) > 64
     or normalized_code !~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' then
    raise exception 'Invalid room code' using errcode = '22023';
  end if;

  if normalized_title is not null and length(normalized_title) > 120 then
    raise exception 'Room title is too long' using errcode = '22023';
  end if;

  return query
    insert into public.rooms as r (room_code, title)
    values (normalized_code, normalized_title)
    returning r.id, r.room_code, r.title, r.created_at;
end;
$$;

revoke all on function public.create_room_metadata(text, text) from public;
grant execute on function public.create_room_metadata(text, text) to anon, authenticated;
