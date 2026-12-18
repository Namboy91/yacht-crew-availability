-- Supabase default privileges grant every command to authenticated when a table is created.
-- Keep only the commands the app uses. Row level security still decides which rows.
revoke all on public.crew_availability from authenticated;
revoke all on public.bookings from authenticated;
revoke all on public.booking_blocks from authenticated;
grant select, insert, delete on public.crew_availability to authenticated;
grant select, insert, update on public.bookings to authenticated;
grant select on public.booking_blocks to authenticated;
