-- Recordatoris per correu el dia abans. Només afegeix coses: no toca cap cita ni cap client.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- remind_to: null vol dir "el correu d'Ajustos"; buit, sense recordatori; altrament, aquella adreça.
alter table public.appts add column remind_to text check (length(remind_to) <= 254);
alter table public.appts add column reminded_at timestamptz;

-- Si la cita canvia de dia o d'hora, cal tornar a avisar.
create function public.reset_reminder() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.date is distinct from old.date or new.time is distinct from old.time then
    new.reminded_at := null;
  end if;
  return new;
end
$$;
revoke all on function public.reset_reminder() from public, anon, authenticated;
create trigger reset_reminder before update on public.appts
  for each row execute function public.reset_reminder();

-- Agafa les cites de demà que toca avisar (a partir de les 9, hora de Madrid) i les marca,
-- perquè dues execucions alhora no enviïn el mateix correu.
create function public.claim_reminders(at timestamptz default now())
returns table (id text, send_to text, name text, date date, "time" text, dur integer, serv text, price numeric, note text, phone text, notes text)
language sql security definer set search_path = '' as $$
  with pick as (
    select a.id, coalesce(a.remind_to, (select c.data ->> 'email' from public.config c where c.id = 'main')) as send_to
    from public.appts a
    where a.st = 'pend' and a.reminded_at is null
      and a.date = (at at time zone 'Europe/Madrid')::date + 1
      and extract(hour from at at time zone 'Europe/Madrid') >= 9
    order by a.time
    limit 40
    for update skip locked
  ), done as (
    update public.appts a set reminded_at = at
    from pick p where a.id = p.id and p.send_to like '%_@_%'
    returning a.*, p.send_to
  )
  select d.id, d.send_to, coalesce(c.name, d.name), d.date, d.time, d.dur, d.serv, d.price, d.note, coalesce(c.phone, ''), coalesce(c.notes, '')
  from done d left join public.clients c on c.id = d.cid
  order by d.time
$$;

-- Si un correu falla, la cita queda lliure per tornar-ho a provar.
create function public.release_reminder(appt text) returns void
language sql security definer set search_path = '' as $$
  update public.appts set reminded_at = null where id = appt
$$;

-- La clau entre el rellotge i la funció es genera aquí i no surt de la base de dades.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'recordatoris');
create function public.check_cron_key(key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets s where s.name = 'recordatoris' and s.decrypted_secret = key)
$$;

revoke all on function public.claim_reminders(timestamptz), public.release_reminder(text), public.check_cron_key(text) from public, anon, authenticated;
grant execute on function public.claim_reminders(timestamptz), public.release_reminder(text), public.check_cron_key(text) to service_role;

select cron.schedule('recordatoris', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://jyznxniozzubvfjwlnxk.supabase.co/functions/v1/recordatoris',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key',
      (select decrypted_secret from vault.decrypted_secrets where name = 'recordatoris')),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
$$);
