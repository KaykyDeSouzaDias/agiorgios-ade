# 0009: A flat, editorial design system drawn from Agios Georgios and Greek architecture

Status: Superseded by [0011](0011-graphite-red-design-system.md)
Date: 2026-12-03

## Context

The app needs its own visual identity before more UI lands, so every feature builds on the same tokens
instead of the default blue shadcn palette. The structure is inspired by Swiss editorial mosaics (flat
full-bleed tiles, strict type scale, color as the hierarchy); the content is original: the name comes
from Agios Georgios (Saint George), and the layout borrows from a Greek temple. No third-party design
files or assets are copied ([ADR 0005](0005-clean-room-no-agpl-code.md) spirit).

## Decision

1. **Tokens in `src/index.css`** (Tailwind v4 `@theme`): a palette from Saint George (crimson, gold,
   steel, marble, obsidian), type scale 15/18/23/35 with positive tracking, 6px base unit, 25px panel
   padding, 20px element gap, radii 0 / 5px / 9999px. Details in [design-system.md](../design-system.md).
2. **Two themes**: Marble (light) and Nox (dark, `.dark` class). Terminals always use a dark surface.
   The choice persists in `localStorage` (`agiorgios.theme`, falling back to the OS preference) and is
   applied before first render; persisting through the Rust store is a later option.
3. **Flat**: no shadows, gradients or blur. Hierarchy comes from panel color and type scale.
4. **Chromatic color only as panel fills.** Text is pure black or white, checked by a test (WCAG AA on
   every panel, AAA on the canvas).
5. **Font**: Inter first, then the system stack. No font package and no network: the app is local-first,
   and a bundled font is a later, separate decision if the system fallback proves inadequate.
6. **Layout metaphor**: pediment, colonnade, frieze, cella, stylobate. Domain terms in code stay
   Workspace, Session, Pane; temple names are only layout region names and optional copy.

## Consequences

- New UI uses the primitives in `src/components/ui`; raw colors and shadows are review rejects.
- `--spacing` is 6px, so Tailwind spacing utilities are multiples of 6px, not 4px.
- Changing a color needs the contrast test to stay green; changing the rules above needs a new ADR.
