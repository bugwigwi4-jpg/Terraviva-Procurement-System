-- Run once in Supabase > SQL Editor. Safe to run again.
create or replace function public.maintenance_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles r join profiles p on p.id = r.user_id
                 where r.user_id = auth.uid() and r.role::text = 'admin' and p.is_active);
$$;

create or replace function public.get_maintenance() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select value::jsonb from app_settings where key = 'maintenance'), '{"enabled":false}'::jsonb);
$$;

create or replace function public.set_maintenance(p_enabled boolean, p_message text, p_until timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not maintenance_is_admin() then raise exception 'Only an administrator can change maintenance mode'; end if;
  insert into app_settings (key, value, description)
  values ('maintenance', jsonb_build_object('enabled', p_enabled, 'message', p_message, 'until', p_until), 'Maintenance mode')
  on conflict (key) do update set value = excluded.value;
end $$;

grant execute on function public.get_maintenance() to anon, authenticated;
grant execute on function public.set_maintenance(boolean, text, timestamptz) to authenticated;

-- Blocks changes by non-admins while maintenance is on, even through the API.
create or replace function public.block_in_maintenance() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and coalesce((get_maintenance()->>'enabled')::boolean, false)
     and not maintenance_is_admin() then
    raise exception 'The system is under maintenance. Please try again later.';
  end if;
  return null;
end $$;

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('drop trigger if exists maintenance_guard on public.%I', t.tablename);
    execute format('create trigger maintenance_guard before insert or update or delete on public.%I for each statement execute function public.block_in_maintenance()', t.tablename);
  end loop;
end $$;
