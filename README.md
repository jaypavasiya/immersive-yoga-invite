# Immersive Yoga Festival · Surat · 19 December 2026

Two mobile-first pages for the Immersive Yoga Festival (Sat 19 Dec 2026, 6–9:30 PM IST, Hall 3, YPD World Convention Centre, Surat).

| Page | Live link | What it's for |
| --- | --- | --- |
| Festival page | https://immersive-yoga-festival.vercel.app | Promotion and booking: petal date reveal, countdown, 3D Hall 3 zone picker, handoff to SortMyScene |
| Guest pass | https://immersive-yoga-festival.vercel.app/pass?to=Priya&zone=shambho | A personal animated invitation for people who have booked |

## How deploys work

The Vercel project `immersive-yoga-festival` is connected to this repo.

- **Push to `main`** → the live site updates automatically, usually within a minute.
- **Push to any other branch** → Vercel builds a separate preview link and leaves the live site alone. Use a branch to try changes first.

There is no build step: it's plain HTML, CSS and JS (`vercel.json` sets this up).

When you change a CSS or JS file, raise its `?v=` number where it's linked (`index.html` for `festival.css` / `festival.js`, `pass.html` for `styles.css` / `app.js`) so browsers fetch the new version instead of a cached one.

## Guest pass links

Add the guest's name and zone to the end of the link:

```
https://immersive-yoga-festival.vercel.app/pass?to=Anita%20Shah&zone=samba
```

- `to=` is the guest's name (`%20` for a space). Without it, the pass reads "You're invited".
- `zone=` is `shambho`, `shankara`, `sadashiv` or `samba`. It colours the ticket and lights up their zone on the hall map.

## Editing details

| What | Where |
| --- | --- |
| Festival date, time, ticket link, zone prices and descriptions | `window.FESTIVAL` near the bottom of `index.html` |
| Pass date, time, doors, venue, map link, "Before you arrive", letter, schedule | `window.EVENT` near the bottom of `pass.html` |

Zone colours match the yoga mats in the final hall layout (Shambho red, Shankara light green, Sadashiv dark green, Samba blue). Keep the two pages' colours in sync.

Lines marked `DUMMY` in `pass.html` are placeholders still to confirm.

## Run it locally

```bash
python3 -m http.server 8765
```

Open http://localhost:8765/ for the festival page and http://localhost:8765/pass.html?to=Priya&zone=shambho for the pass. (On Vercel the pass is at `/pass`.)

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `festival.css`, `festival.js` | Festival page |
| `pass.html`, `styles.css`, `app.js` | Guest pass |
| `vendor/` | GSAP 3.12.5, ScrollTrigger, Lenis 1.1.13, stored locally so the pages need no CDN |
| `media/` | Photos, petals, art, audio |
| `vercel.json` | Static site settings and clean URLs |

Type is Fraunces (headings) with Inter (body). Visitors who prefer reduced motion get the complete pages without animation.

## Credits

- **Photos** in `media/` are from the Immersive Yoga experience (immersive-yoga.vercel.app).
- **Meditation figure** (`media/art/yogi.svg`): adapted from "Lotus position" by Bryan Helfrich / Alias52, Wikimedia Commons, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Recoloured.
- **Music** (`media/audio/music.m4a`): "Meditation Impromptu 02" by Kevin MacLeod (incompetech.com), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Re-encoded.
- **Singing bowl** (`media/audio/bowl.m4a`): hand-forged Nepalese Full Moon singing bowl recording by JAMBATI eu, Wikimedia Commons, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Re-encoded.
- **Petals, mandalas, arch, garland, diyas and dividers** were drawn for this project.
- **GSAP and ScrollTrigger** are under GreenSock's standard license; **Lenis** is MIT.

The same credits appear on the pass page and in `media/art/CREDITS.txt`.
