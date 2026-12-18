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

## Photographs

Every picture is stored in the repo. None are hotlinked.

| File | What it shows | Source | License |
| --- | --- | --- | --- |
| `assets/hero.jpg` | Superyacht deck off Cannes | [redcharlie on Unsplash](https://unsplash.com/photos/white-and-black-ship-on-sea-under-blue-sky-during-daytime-h2_OMqGcAHU) | [Unsplash License](https://unsplash.com/license) |
| `assets/engine-pipes.jpg` | Painted pipework, gauges, and polished machinery | [Magda Ehlers on Pexels](https://www.pexels.com/photo/red-and-gray-industrial-machinery-2569842/) | [Pexels License](https://www.pexels.com/license/) |
| `assets/engine-brass.jpg` | Polished engine with brass and copper pipes | [Nicholas Derio Palacios on Pexels](https://www.pexels.com/photo/pipes-of-vintage-engine-13528013/) | [Pexels License](https://www.pexels.com/license/) |
| `assets/engine-board.jpg` | Clean switchboard with gauges and buttons | [Hert Niks on Pexels](https://www.pexels.com/photo/a-control-panel-with-several-buttons-and-gauges-27926530/) | [Pexels License](https://www.pexels.com/license/) |
| `assets/engine-ship.jpg` | Ship alley with valves and pipework | [ebuyıldız on Pexels](https://www.pexels.com/photo/valves-and-pipes-of-ship-17776067/) | [Pexels License](https://www.pexels.com/license/) |

The same credits are in the site footer.

## Local preview

Serve this folder over HTTP (opening the file directly will not complete magic-link sign-in).
