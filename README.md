# Yacht Engineer Availability

A free, static site for yacht engineers on rotation or between jobs. Engineers, captains, and crew agents sign in with an email magic link (Supabase Auth). Engineers keep a rank, a rotation status, open days, tickets, and engine experience. Captains and crew agents search by rank and dates and post engineering jobs only.

The stored role for an engineer is still `crew`, so the existing row-level policies keep working. The site calls that role Engineer.

## Live site

https://namboy91.github.io/yacht-crew-availability/

The frontend uses only the Supabase publishable (anon) key. Row Level Security on the project enforces who can read or write.

## Auth URL configuration

In the Supabase dashboard: **Authentication → URL Configuration**

- Site URL: `https://namboy91.github.io/yacht-crew-availability/`
- Redirect URLs: `https://namboy91.github.io/yacht-crew-availability/` and `https://namboy91.github.io/yacht-crew-availability/**`

## Availability and bookings

Engineers are not available until they pick days on the calendar. Captains and crew agents can request only those days. The engineer accepts or declines in the app. Accepted days are booked and cannot be requested again. Nothing is emailed or texted.

The tables, the `agent` role, and the row level security are in `supabase/migrations`. They have been applied to the Supabase project. Contact stays email only.

## Profile check

Signed-in engineers see a checklist on My profile. It checks rank, rotation status, open days, tickets, and engineering experience (metres, GT, engines, kW, and years). Captains see one for their account and for each job post. Job posts have to be Chief Engineer, 2nd Engineer, 3rd Engineer, ETO, or Sole Engineer. Availability whose end date is in the past counts as missing. The site owner also has an Engineer check page. The rules live in `completeness.js`.

```
node --test tests/completeness.test.js
```

## Photographs

Every picture is stored in the repo. None are hotlinked. The map lives in `config.js` under `photos`. Each key is one page or one homepage section, and no file is used twice. To put a photograph of M/Y Over the Rainbow on a page, replace that key’s `file`, `alt`, `by`, and `url`.

| Key | File | Where | Source | License |
| --- | --- | --- | --- | --- |
| `homeHero` | `assets/hero.jpg` | Homepage hero | [redcharlie on Unsplash](https://unsplash.com/photos/white-and-black-ship-on-sea-under-blue-sky-during-daytime-h2_OMqGcAHU) | [Unsplash License](https://unsplash.com/license) |
| `homePipes` | `assets/engine-pipes.jpg` | Homepage engineering | [Magda Ehlers on Pexels](https://www.pexels.com/photo/red-and-gray-industrial-machinery-2569842/) | [Pexels License](https://www.pexels.com/license/) |
| `homeBrass` | `assets/engine-brass.jpg` | Homepage engineering | [Nicholas Derio Palacios on Pexels](https://www.pexels.com/photo/pipes-of-vintage-engine-13528013/) | [Pexels License](https://www.pexels.com/license/) |
| `homeBoard` | `assets/engine-board.jpg` | Homepage engineering | [Hert Niks on Pexels](https://www.pexels.com/photo/a-control-panel-with-several-buttons-and-gauges-27926530/) | [Pexels License](https://www.pexels.com/license/) |
| `homeNew` | `assets/engine-modern.jpg` | Homepage, new-school plant | [Policarpo Brito on Pexels](https://www.pexels.com/photo/stainless-steel-industrial-equipment-in-a-factory-33514501/) | [Pexels License](https://www.pexels.com/license/) |
| `homeTools` | `assets/tools-flat.jpg` | Homepage workshop | [energepic.com on Pexels](https://www.pexels.com/photo/175039/) | [Pexels License](https://www.pexels.com/license/) |
| `signIn` | `assets/yacht-aerial.jpg` | Sign in | [Oriana Polito on Pexels](https://www.pexels.com/photo/aerial-view-of-a-white-yacht-on-the-sea-9408818/) | [Pexels License](https://www.pexels.com/license/) |
| `role` | `assets/yacht-bow.jpg` | Choose your role | [Faruk Tokluoğlu on Pexels](https://www.pexels.com/photo/a-top-view-of-a-yacht-on-the-ocean-8013863/) | [Pexels License](https://www.pexels.com/license/) |
| `crewProfile` | `assets/engine-ship.jpg` | Crew profile | [ebuyıldız on Pexels](https://www.pexels.com/photo/valves-and-pipes-of-ship-17776067/) | [Pexels License](https://www.pexels.com/license/) |
| `profileEdit` | `assets/room-gauges.jpg` | Edit crew profile | [Derwin Edwards on Pexels](https://www.pexels.com/photo/devices-and-electronics-in-room-10855020/) | [Pexels License](https://www.pexels.com/license/) |
| `crewList` | `assets/room-valves.jpg` | Engineer list | [Muhammad Azmir on Pexels](https://www.pexels.com/photo/industrial-submarine-control-room-interior-35253100/) | [Pexels License](https://www.pexels.com/license/) |
| `jobs` | `assets/gears.jpg` | Job posts | [Pixabay on Pexels](https://www.pexels.com/photo/gears-cogs-machine-machinery-159298/) | [Pexels License](https://www.pexels.com/license/) |
| `jobEdit` | `assets/ship-telegraph.jpg` | Edit a job | [Alexander Popovkin on Pexels](https://www.pexels.com/photo/metal-lever-inside-a-vintage-ship-12897210/) | [Pexels License](https://www.pexels.com/license/) |
| `dashboard` | `assets/yacht-running.jpg` | Captain and crew-agent dashboard | [Pixabay on Pexels](https://www.pexels.com/photo/luxury-yacht-boat-speed-water-163236/) | [Pexels License](https://www.pexels.com/license/) |
| `captainProfile` | `assets/yacht-corridor.jpg` | Captain or agent profile | [Lachlan Ross on Pexels](https://www.pexels.com/photo/narrow-corridor-in-modern-boat-in-daytime-6510293/) | [Pexels License](https://www.pexels.com/license/) |
| `account` | `assets/sea-horizon.jpg` | Captain or agent details | [Kellie Churchman on Pexels](https://www.pexels.com/photo/landscape-photograph-of-body-of-water-1001682/) | [Pexels License](https://www.pexels.com/license/) |
| `owner` | `assets/ship-levers.jpg` | Owner engineer check | [HONG SON on Pexels](https://www.pexels.com/photo/close-up-of-the-switches-on-the-ship-17126293/) | [Pexels License](https://www.pexels.com/license/) |

`assets/ship-levers.jpg` is cropped from the top of the source so a hand at the bottom edge is not in the file. `assets/tools-flat.jpg` is cropped so a branded tape measure is not in the file. The footer lists the same photographers, built from this map.

## Local preview

Serve this folder over HTTP (opening the file directly will not complete magic-link sign-in).
