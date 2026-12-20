create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) >= 3),
  confirmed boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.rsvps enable row level security;

create policy "Organizadoras autenticadas leem confirmados"
on public.rsvps
for select
to authenticated
using (true);

create table if not exists public.event_settings (
  id int primary key check (id = 1),
  confirmed_year int null check (confirmed_year >= 2026 and confirmed_year <= 2035),
  updated_at timestamptz not null default now()
);

insert into public.event_settings (id, confirmed_year)
values (1, 2027)
on conflict (id) do update set confirmed_year = excluded.confirmed_year;

alter table public.event_settings enable row level security;

create policy "Leitura pública apenas do ano confirmado"
on public.event_settings
for select
to anon, authenticated
using (true);

create policy "Apenas organizadoras atualizam o ano"
on public.event_settings
for all
to authenticated
using (true)
with check (true);