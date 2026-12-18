-- Additive engineer fields. The stored role stays "crew"; the site calls that role Engineer.
-- Existing policies that check role = 'crew' keep working.

alter table public.profiles
  add column if not exists work_status text,
  add column if not exists rotation_pattern text,
  add column if not exists next_off_start date,
  add column if not exists next_off_end date;

alter table public.profiles
  drop constraint if exists profiles_work_status_check;

alter table public.profiles
  add constraint profiles_work_status_check
  check (work_status is null or work_status in ('on_rotation', 'between_jobs'));

alter table public.profiles
  drop constraint if exists profiles_engineer_position;

alter table public.profiles
  add constraint profiles_engineer_position
  check (
    role is distinct from 'crew'
    or position is null
    or position in (
      'Chief Engineer',
      '2nd Engineer',
      '3rd Engineer',
      'ETO',
      'Sole Engineer'
    )
  );

alter table public.job_posts
  drop constraint if exists job_posts_engineering_role;

alter table public.job_posts
  add constraint job_posts_engineering_role
  check (
    role_needed in (
      'Chief Engineer',
      '2nd Engineer',
      '3rd Engineer',
      'ETO',
      'Sole Engineer'
    )
  );

update public.profiles
set position = 'Chief Engineer'
where lower(email) = 'podevillet@hotmail.com'
  and role = 'crew';
