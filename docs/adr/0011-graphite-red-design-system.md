# 0011: Graphite Red replaces the Greek-temple design system

Status: Accepted
Date: 2026-12-04
Supersedes: [0009](0009-design-system.md)

## Context

[ADR 0009](0009-design-system.md) gave the app a flat, editorial identity (Marble/Nox themes, chromatic
panel fills, a temple layout, one weight of Inter). The maintainer then explored layouts in Google
Stitch and chose a different direction: a dark, precise "Graphite" workspace with red as the brand
accent. The design system document exported from that project is the new source of truth.

## Decision

1. **One dark theme.** The light theme (Marble), the theme toggle and `localStorage["agiorgios.theme"]`
   are removed. Terminals and chrome share the same dark palette.
2. **A flush frame around one card.** True Black (`#000`) → Obsidian Canvas (`#0a0a0a`) → Charcoal
   Surface (`#171717`). The title bar, rail and status bar are flush with the window and separated by
   `#262626` 1px borders (`#464646` for selected items); the work area is a single card with a 10px
   radius and 8px of canvas around it.
3. **Red is the accent, used sparingly.** `primary` `#b91c1c` (text `#fafafa`) for brand fills,
   `signal` `#ef4444` for active states, links and indicators. The main action is Paper White
   (`#e5e5e5`, text `#171717`).
4. **Type**: Inter (400–700) for the interface, JetBrains Mono for terminals, diffs, branches and paths.
   Scale 10/12/14/16/20/24/36/60. Negative tracking only on the two largest sizes.
5. **Space and shape**: 8px base unit; radii 4 / 8 (buttons) / 10 (panels, cards, inputs) / 20 (badges) / pill.
6. **Elevation**: one shadow (`0 4px 4px rgba(0,0,0,.25)`) for modals and raised controls; depth otherwise
   comes from surface layering and borders. Transitions take 100ms and are disabled under
   `prefers-reduced-motion`.
7. **Layout**: frameless window with a custom title bar (minimize, maximize, close; drag region), a
   240px collapsible rail, one work card with the session strip on top, and a status bar. With no
   workspace open the card shows the home: Saint George ASCII art, a call to create a workspace and
   three local facts. The temple region names and the Greek-key meander are dropped. The window
   controls need `decorations: false` and four `core:window:*` permissions in the main capability.
8. **Fonts stay local**: no font package, no network (system fallback), as in 0009.

## Consequences

- `docs/design-system.md`, `src/index.css`, the `src/components/ui` primitives and the shell are rewritten.
- `src/lib/tokens.test.ts` keeps guarding contrast (AA for text and accents, AAA for ink, 3:1 focus ring).
  `ash` (`#737373`) is below 4.5:1 on the dark surfaces, so it is for disabled or decorative use only, never text.
- Components named in the design brief but not yet needed (tabs, modal, table, icon button) are added
  with the first feature that uses them, not ahead of it.
- Users who wanted a light theme have none until a new ADR adds it.
