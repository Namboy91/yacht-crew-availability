-- Availability days and booking requests.
-- Run this file first. The enum value "agent" is added here and used in the next file,
-- because Postgres cannot use a new enum value in the same transaction that adds it.

alter type public.user_role add value if not exists 'agent';

alter table public.profiles
  add column if not exists agency_name text;

create table if not exists public.crew_availability (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  unique (profile_id, day)
);

create index if not exists crew_availability_day_idx
  on public.crew_availability (day);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  crew_profile_id uuid not null references public.profiles (id) on delete cascade,
  requester_profile_id uuid not null references public.profiles (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  yacht_name text,
  position text,
  note text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  requester_name text,
  requester_role text,
  crew_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_date <= end_date),
  check (note is null or char_length(note) <= 500)
);

create index if not exists bookings_crew_status_idx
  on public.bookings (crew_profile_id, status);

create index if not exists bookings_requester_idx
  on public.bookings (requester_profile_id);

create table if not exists public.booking_blocks (
  booking_id uuid primary key references public.bookings (id) on delete cascade,
  crew_profile_id uuid not null references public.profiles (id) on delete cascade,
  start_date date not null,
  end_date date not null
);

create index if not exists booking_blocks_crew_idx
  on public.booking_blocks (crew_profile_id);

alter table public.crew_availability enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_blocks enable row level security;

revoke all on public.crew_availability from public, anon;
revoke all on public.bookings from public, anon;
revoke all on public.booking_blocks from public, anon;

revoke all on public.crew_availability from authenticated;
revoke all on public.bookings from authenticated;
revoke all on public.booking_blocks from authenticated;
grant select, insert, delete on public.crew_availability to authenticated;
grant select, insert, update on public.bookings to authenticated;
grant select on public.booking_blocks to authenticated;

drop policy if exists "crew manage own availability" on public.crew_availability;
create policy "crew manage own availability"
  on public.crew_availability
  for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = crew_availability.profile_id
        and p.user_id = (select auth.uid())
        and p.role = 'crew'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = crew_availability.profile_id
        and p.user_id = (select auth.uid())
        and p.role = 'crew'
    )
  );

drop policy if exists "signed in read crew availability" on public.crew_availability;
create policy "signed in read crew availability"
  on public.crew_availability
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = crew_availability.profile_id
        and p.role = 'crew'
    )
  );

drop policy if exists "signed in read booked spans" on public.booking_blocks;
create policy "signed in read booked spans"
  on public.booking_blocks
  for select
  to authenticated
  using (true);

drop policy if exists "crew reads own requests" on public.bookings;
create policy "crew reads own requests"
  on public.bookings
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = bookings.crew_profile_id
        and p.user_id = (select auth.uid())
    )
  );

drop policy if exists "requester reads own bookings" on public.bookings;
create policy "requester reads own bookings"
  on public.bookings
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = bookings.requester_profile_id
        and p.user_id = (select auth.uid())
    )
  );

drop policy if exists "owner reads all bookings" on public.bookings;
create policy "owner reads all bookings"
  on public.bookings
  for select
  to authenticated
  using (
    lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'podevillet@hotmail.com'
  );

drop policy if exists "crew updates own requests" on public.bookings;
create policy "crew updates own requests"
  on public.bookings
  for update
  to authenticated
  using (
    status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = bookings.crew_profile_id
        and p.user_id = (select auth.uid())
        and p.role = 'crew'
    )
  )
  with check (
    status in ('accepted', 'declined')
    and exists (
      select 1 from public.profiles p
      where p.id = bookings.crew_profile_id
        and p.user_id = (select auth.uid())
        and p.role = 'crew'
    )
  );
