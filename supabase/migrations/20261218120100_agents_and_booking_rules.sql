-- Uses the "agent" enum value added in the previous migration.
-- Captains and crew agents can post jobs and request bookings.
-- The owner sign-in can read agent profiles. Captain profiles stay private.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.enforce_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date;
  uid uuid;
  requester public.profiles%rowtype;
  crew public.profiles%rowtype;
  digits text;
begin
  uid := auth.uid();
  if uid is null then
    raise exception 'Sign in required';
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'pending' then
      raise exception 'New requests start as pending';
    end if;
    if new.start_date is null or new.end_date is null or new.start_date > new.end_date then
      raise exception 'Choose a start and end date';
    end if;
    if new.end_date - new.start_date > 366 then
      raise exception 'That range is too long to book in one request';
    end if;
    if coalesce(btrim(new.yacht_name), '') = '' or coalesce(btrim(new.position), '') = '' then
      raise exception 'Add the yacht name and the position';
    end if;
    digits := regexp_replace(coalesce(new.note, ''), '\D', '', 'g');
    if length(digits) >= 8 then
      raise exception 'Contact is by email only. Do not put a phone number in the note';
    end if;

    select * into requester from public.profiles where id = new.requester_profile_id;
    if requester.id is null
       or requester.user_id is distinct from uid
       or requester.role not in ('captain', 'agent') then
      raise exception 'Only a captain or crew agent can send a request';
    end if;

    select * into crew from public.profiles where id = new.crew_profile_id;
    if crew.id is null or crew.role is distinct from 'crew' then
      raise exception 'Bookings are for crew profiles';
    end if;

    new.requester_name := requester.full_name;
    new.requester_role := requester.role::text;
    new.crew_name := crew.full_name;
    new.updated_at := now();

    d := new.start_date;
    while d <= new.end_date loop
      if not exists (
        select 1 from public.crew_availability a
        where a.profile_id = new.crew_profile_id and a.day = d
      ) then
        raise exception 'That range includes a day the crew member has not opened';
      end if;
      if exists (
        select 1 from public.booking_blocks b
        where b.crew_profile_id = new.crew_profile_id
          and d between b.start_date and b.end_date
      ) then
        raise exception 'That range includes a day that is already booked';
      end if;
      d := d + 1;
    end loop;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if not exists (
      select 1 from public.profiles p
      where p.id = old.crew_profile_id
        and p.user_id = uid
        and p.role = 'crew'
    ) then
      raise exception 'You cannot change this request';
    end if;
    if old.status is distinct from 'pending' then
      raise exception 'This request is already decided';
    end if;
    if new.status not in ('accepted', 'declined') then
      raise exception 'Accept or decline the request';
    end if;
    if new.crew_profile_id is distinct from old.crew_profile_id
       or new.requester_profile_id is distinct from old.requester_profile_id
       or new.start_date is distinct from old.start_date
       or new.end_date is distinct from old.end_date
       or new.yacht_name is distinct from old.yacht_name
       or new.position is distinct from old.position
       or new.note is distinct from old.note
       or new.requester_name is distinct from old.requester_name
       or new.requester_role is distinct from old.requester_role
       or new.crew_name is distinct from old.crew_name
    then
      raise exception 'Only the status can change';
    end if;
    if new.status = 'accepted' then
      if exists (
        select 1 from public.booking_blocks b
        where b.crew_profile_id = new.crew_profile_id
          and b.start_date <= new.end_date
          and b.end_date >= new.start_date
      ) then
        raise exception 'Those days are already booked';
      end if;
      insert into public.booking_blocks (booking_id, crew_profile_id, start_date, end_date)
      values (new.id, new.crew_profile_id, new.start_date, new.end_date);
    end if;
    new.updated_at := now();
    return new;
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_booking() from public, anon, authenticated;

drop trigger if exists bookings_enforce on public.bookings;
create trigger bookings_enforce
  before insert or update on public.bookings
  for each row execute function private.enforce_booking();

drop policy if exists "captain or agent inserts pending booking" on public.bookings;
create policy "captain or agent inserts pending booking"
  on public.bookings
  for insert
  to authenticated
  with check (
    status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = requester_profile_id
        and p.user_id = (select auth.uid())
        and p.role in ('captain', 'agent')
    )
    and exists (
      select 1 from public.profiles c
      where c.id = crew_profile_id
        and c.role = 'crew'
    )
  );

drop policy if exists "owner reads agent profiles" on public.profiles;
create policy "owner reads agent profiles"
  on public.profiles
  for select
  to authenticated
  using (
    role = 'agent'
    and lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'podevillet@hotmail.com'
  );

drop policy if exists "agents insert jobs" on public.job_posts;
create policy "agents insert jobs"
  on public.job_posts
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = job_posts.captain_id
        and p.user_id = (select auth.uid())
        and p.role = 'agent'
    )
  );

drop policy if exists "agents update own jobs" on public.job_posts;
create policy "agents update own jobs"
  on public.job_posts
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = job_posts.captain_id
        and p.user_id = (select auth.uid())
        and p.role = 'agent'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = job_posts.captain_id
        and p.user_id = (select auth.uid())
        and p.role = 'agent'
    )
  );

drop policy if exists "agents delete own jobs" on public.job_posts;
create policy "agents delete own jobs"
  on public.job_posts
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = job_posts.captain_id
        and p.user_id = (select auth.uid())
        and p.role = 'agent'
    )
  );
