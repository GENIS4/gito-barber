-- Correus que rebran accés així que se'ls creï l'usuari a Supabase.
create table public.invites (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('editor', 'propietari'))
);
alter table public.invites enable row level security;
revoke all on public.invites from anon, authenticated;

create function public.add_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.members (user_id, role)
  select new.id, i.role from public.invites i where i.email = lower(new.email)
  on conflict (user_id) do nothing;
  return new;
end
$$;
revoke all on function public.add_member() from public, anon, authenticated;

create trigger add_member after insert on auth.users
  for each row execute function public.add_member();
