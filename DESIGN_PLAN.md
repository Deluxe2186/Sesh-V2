# Sesh design

Sesh tells Lagos skaters whether anyone is skating, before they sit in traffic to find out.
Mobile first, light on data, light and dark themes.

Source of truth: tokens live in `src/app/globals.css`, Tailwind maps them in `tailwind.config.ts`.
The landing page has its own scoped sheet, `src/app/(marketing)/landing.css`.

## The line

The one thing Sesh should be remembered by. Skaters call a run of tricks through a spot a line, so
every spot is drawn side-on from its real obstacles, on one piece of ground.

- `src/lib/line.ts` holds the strokes. Each obstacle has a shape and the path a board takes over it.
- `SpotLine` draws a whole spot. `ObstacleGlyph` draws one obstacle. `ObstaclePicker` picks them.
- **The board only rolls when somebody is really skating there.** Never use it as decoration in the
  app. The landing page is the one place it is an illustration, and it explains the rule.
- It replaces stock illustrations: no-photo thumbnails, auth pages, not found, errors, offline.
- Reduced motion hides the board and draws the line at once.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | `#f6f4ef` | `#0e0e10` | Page. Baked into the loader images, so don't change it alone |
| `foreground` | `#111111` | `#f4f4f5` | Text, ordinary buttons, anything selected |
| `accent` | `#ff5a1f` | `#ff5a1f` | Live or go, nothing else |

- **Orange means live or go**: live counts, a session in progress, Start, Join, Open the map.
  Selected tabs, links, focus rings and other buttons are ink.
- Text on orange is `#160a04`. Put `.on-live` on an orange surface to switch its children over.
- Green is only for "all clear" and "approved".
- The heatmap has its own four-step ramp from light to dark, one per theme.

## Type

Archivo, one variable font, used at three widths.

- `.type-poster`: 125% wide, weight 800. Page titles, live counts, the wordmark.
- `.font-display`: 115% wide. Section and dialog titles.
- Normal width: everything else. Body is 15 or 16px, never below 14px for something people must read.
- Sentence case. No small spaced-out capitals.

## Layout

- Pages are sections divided by a hairline. A box is for something that is one object: the live
  session, a plan.
- Radius: full for buttons and chips, 14px for fields, 24 to 28px for cards and sheets.
- Explore and Heatmap are a full map with a sheet over it: draggable on phones, a side panel on
  desktop (`MapSheet`).
- One top bar everywhere. Phones also get the tab bar.
- Dialogs rise from the bottom on phones.

## Floor

- Touch targets are at least 44px, main fields and buttons 48px.
- Focus is always visible, in ink. Fields draw their own ring.
- Reduced motion and low data mode are respected.
- Tailwind is 3.3: opacity steps it doesn't know (such as `/15`) are dropped silently unless they are
  listed in `tailwind.config.ts`.

## Words

Plain verbs, said from the skater's side. A button names what happens ("Send for review"). Errors say
what to do next. Empty screens say how to fill them. Never invent numbers.
