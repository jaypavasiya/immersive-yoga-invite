# Immersive Yoga — guest invitation

An animated, mobile-first web invitation for ticket holders of the Immersive Yoga session on 19 December 2026.

The flow: a gate with a ticket ("Put on your headset"), then the hero, a personal letter, a petal-covered date to brush aside, the headset story, the evening's six stages, past moments, the guest's pass, the host, and a closing lotus.

## Run it locally

It is a static site, so any static server works:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765/?to=Priya

## Personalise each guest's link

Add the guest's name with `?to=`:

```
index.html?to=Priya
```

Without a name, the invitation reads "Dear friend,".

## Edit the event details

Everything a guest reads is in the `window.EVENT` block near the bottom of `index.html`: start time and timezone, doors, venue, address, map link, what to bring, the letter and the schedule.

**Lines marked `DUMMY` are placeholders.** Replace them before sending.

When you change `styles.css` or `app.js`, raise the `?v=` number on their links in `index.html` so guests' browsers fetch the new version.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Markup and the event config |
| `styles.css` | All styling; animation-only states live under `html.motion` |
| `app.js` | Behaviour and motion (GSAP + ScrollTrigger + Lenis) |
| `vendor/` | GSAP 3.12.5, ScrollTrigger, Lenis 1.1.13, stored locally so the page needs no CDN |
| `media/` | Photos, petals, art, audio |

Guests who prefer reduced motion get the complete page without animation.

## Credits

- **Photos** in `media/*.webp` and `media/thumbs/` are from the event's own site (immersive-yoga.vercel.app).
- **Meditation figure** (`media/art/yogi.svg`): adapted from "Lotus position" by Bryan Helfrich / Alias52, Wikimedia Commons, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Recoloured.
- **Diya lamp** (`media/art/diya.svg`): Microsoft Fluent Emoji, MIT License, via Wikimedia Commons.
- **Music** (`media/audio/music.m4a`): "Meditation Impromptu 02" by Kevin MacLeod (incompetech.com), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Re-encoded.
- **Singing bowl** (`media/audio/bowl.m4a`): hand-forged Nepalese Full Moon singing bowl recording by JAMBATI eu, Wikimedia Commons, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Re-encoded.
- **Petals, mandalas, arch, garland and dividers** were drawn for this invitation.
- **GSAP and ScrollTrigger** are under GreenSock's standard license; **Lenis** is MIT.

The same credits appear on the page and in `media/art/CREDITS.txt`.
