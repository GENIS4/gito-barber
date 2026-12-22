-- Gito Barber: taules, permisos i temps real.
create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('editor', 'propietari')),
  created_at timestamptz not null default now()
);
comment on table public.members is 'Qui pot entrar. Tenir un compte no n''hi ha prou: cal ser en aquesta llista.';

create table public.clients (
  id text primary key,
  name text not null check (length(trim(name)) between 1 and 80),
  phone text not null default '',
  email text not null default '',
  okmsg boolean not null default false,
  hair text not null default 'degradat',
  col text not null default 'castany',
  skin text not null default 'mitjana',
  beard boolean not null default false,
  serv text not null default '',
  notes text not null default '' check (length(notes) <= 500),
  bday date,
  created_at timestamptz not null default now()
);

-- cid no és clau forana expressament: si s'esborra un client, el que ha pagat es manté a la caixa
-- i, si es desfà l'esborrat, recupera el seu historial.
create table public.appts (
  id text primary key,
  cid text,
  name text not null,
  date date not null,
  time text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  dur integer not null default 30 check (dur between 5 and 480),
  serv text not null default 'Tall',
  price numeric(8,2) not null default 4 check (price >= 0),
  st text not null default 'pend' check (st in ('pend', 'fet', 'no')),
  note text not null default '',
  told boolean not null default false,
  created_at timestamptz not null default now()
);
create index appts_date on public.appts (date);

create table public.config (
  id text primary key check (id = 'main'),
  data jsonb not null default '{}'
);
insert into public.config (id) values ('main');

-- El rol de qui ha entrat, o res si no és membre.
create function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m where m.user_id = (select auth.uid())
$$;
revoke all on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;

alter table public.members enable row level security;
alter table public.clients enable row level security;
alter table public.appts enable row level security;
alter table public.config enable row level security;

revoke all on public.members, public.clients, public.appts, public.config from anon, authenticated;
grant select, insert, update, delete on public.clients, public.appts to authenticated;
grant select, insert, update on public.config to authenticated;

create policy "membres" on public.clients for all to authenticated
  using ((select public.my_role()) is not null) with check ((select public.my_role()) is not null);
create policy "membres" on public.appts for all to authenticated
  using ((select public.my_role()) is not null) with check ((select public.my_role()) is not null);
create policy "membres" on public.config for all to authenticated
  using ((select public.my_role()) is not null) with check ((select public.my_role()) is not null);

alter publication supabase_realtime add table public.clients, public.appts, public.config;
