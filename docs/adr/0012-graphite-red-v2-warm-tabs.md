# 0012: Graphite Red V2, a warm palette with tabs fused to the card

Status: Accepted
Date: 2026-12-11
Supersedes: the palette, frame and layout parts of [0011](0011-graphite-red-design-system.md)

## Context

The maintainer reworked the whole app in Google Stitch ("Agiorgios V2 - Tabs Integradas") to freshen the
layout. Same dark, red-accented identity as [ADR 0011](0011-graphite-red-design-system.md), but warmer and
with a different frame.

## Decision

1. **Warm palette, same token names.** `void` and `canvas` `#14130f`, `surface` `#1a1814`, `edge` `#272521`,
   `edge-strong` `#3d3a34`, `primary` `#c1121f`. `signal`, `ok`, `warn`, `danger`, `ink`, `fog` and `ash`
   keep their values. Keeping the names means components needed no rewrite; `tokens.test.ts` still guards contrast.
2. **No flush frame.** The title bar, the rail and the status bar sit on the canvas with no borders. The
   work area is one card on `surface` (12px radius, 1px `edge`) with 8px around it.
3. **Tabs fused to the card.** Open sessions are tabs on the top edge of the card, drawn only while there is
   a tab or a running terminal. The open tab shares the card's surface, so it melts into the page header.
4. **One page header.** Every page of the card starts with `PageHeader`: the rail chevron, the title and a
   caption on the left, the actions on the right (the main one last, in red).
5. **Collapsible rail.** 224px expanded, 56px collapsed to icons (names in `aria-label` and `title`); the
   chevron lives in the page header, not in a strip.
6. **Red is the main action.** `Button` `primary` is now brand red; `secondary` is `edge` with a Steel Border.
   Selected options (radio cards, rail item) use a red outline or a red icon.
7. **Session views.** A session has underline tabs: Terminais (the dockable terminals, full width) and
   Alterações (the live read-only diff). The diff is no longer a side card.
8. **Shape**: radii 6 (small), 8 (buttons), 10 (inputs), 12 (cards and modals), pill.

## Consequences

- Stitch features that the app does not have (Checks locais, Codex, "Pausar todos", activity data) were
  not built; each is an explicit decision for the maintainer.
- The Stitch grid of fixed terminals was not adopted: the dockable terminals stay.
