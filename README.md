# Yacht Crew Availability

A free, static crew-availability site. Captains and crew sign in with an email magic link (Supabase Auth). Crew keep a profile, availability windows, and CV. Captains search by role and dates and can post jobs.

## Live site

https://namboy91.github.io/yacht-crew-availability/

The frontend uses only the Supabase publishable (anon) key. Row Level Security on the project enforces who can read or write.

## Auth URL configuration

In the Supabase dashboard: **Authentication → URL Configuration**

- Site URL: `https://namboy91.github.io/yacht-crew-availability/`
- Redirect URLs: `https://namboy91.github.io/yacht-crew-availability/` and `https://namboy91.github.io/yacht-crew-availability/**`

## Availability and bookings

Crew are not available until they pick days on the calendar. Captains and crew agents can request only those days. The crew member accepts or declines in the app. Accepted days are booked and cannot be requested again. Nothing is emailed or texted.

The tables, the `agent` role, and the row level security are in `supabase/migrations`. They have been applied to the Supabase project. Contact stays email only.

## Profile check

Signed-in crew see a checklist on My profile. Captains see one for their account and for each job post. Availability whose end date is in the past counts as missing. The site owner also has a Crew check page that scores crew profiles the sign-in can already read. The rules live in `completeness.js`.

```
node --test tests/completeness.test.js
```

## Photograph

The homepage hero is a self-hosted copy of a photograph by [redcharlie](https://unsplash.com/photos/white-and-black-ship-on-sea-under-blue-sky-during-daytime-h2_OMqGcAHU) on Unsplash, used under the [Unsplash License](https://unsplash.com/license). It is stored at `assets/hero.jpg` and is not hotlinked.

## Local preview

Serve this folder over HTTP (opening the file directly will not complete magic-link sign-in).
