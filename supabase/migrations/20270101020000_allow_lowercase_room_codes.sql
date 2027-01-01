-- Allow lowercase letters in room codes while preserving their exact case.
alter table public.rooms drop constraint if exists rooms_room_code_format;
alter table public.rooms
  add constraint rooms_room_code_format check (
    length(room_code) between 4 and 64
    and room_code ~ '^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$'
  );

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
     or normalized_code !~ '^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$' then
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
