# Design system

Flat, editorial, and architectural. Structure borrows from Swiss editorial mosaics; identity comes from
Agios Georgios (Saint George) and Greek temples. Decision record: [ADR 0009](adr/0009-design-system.md).
Tokens live in `src/index.css`; primitives in `src/components/ui`; strings in `src/lib/i18n`.

## Principles

- **Flat.** No shadows, gradients or blur. Hierarchy is color and scale, never elevation.
- **Full-bleed tiles.** Regions are panels that touch; the canvas shows through as a 6px gutter. No
  centered max-width containers.
- **Color lives in panels.** Chromatic colors are panel fills only, never text, borders or button fills.
- **Pure text.** `#000` on Marble, `#fff` on Nox. No near-black.
- **One typeface, one weight.** Inter, weight 400. Bold (700) only for rare micro-labels.
- **Warm and cool alternate** when panels sit side by side (crimson/gold with steel).

## Tokens

| Token      | Marble (light) | Nox (dark) | Text on it (Marble / Nox) | Contrast (Marble / Nox) |
| ---------- | -------------- | ---------- | ------------------------- | ----------------------- |
| `canvas`   | `#ffffff`      | `#000000`  | `#000` / `#fff`           | 21.0 / 21.0             |
| `crimson`  | `#b3202f`      | `#8c1824`  | `#fff` / `#fff`           | 6.64 / 9.25             |
| `gold`     | `#e3b23c`      | `#d9a92e`  | `#000` / `#000`           | 10.70 / 9.66            |
| `steel`    | `#a7b4c4`      | `#3b4757`  | `#000` / `#fff`           | 9.97 / 9.44             |
| `marble`   | `#f1ede4`      | `#e8e3d8`  | `#000` / `#000`           | 17.97 / 16.41           |
| `obsidian` | `#0a0a0b`      | `#14110f`  | `#fff` / `#fff`           | 19.79 / 18.80           |
| `terminal` | `#0a0a0b`      | `#0a0a0b`  | `#fff`                    | 19.79                   |

Every pair is at least WCAG AA (4.5:1) for text; `src/lib/tokens.test.ts` fails if a token change breaks it.
Use `bg-crimson text-on-crimson` (same for the others), or the `Panel` component.

- **Type**: `text-body` 15px (0.01em), `text-lead` 18px (0.014em), `text-title` 23px (0.019em),
  `text-display` 35px (0.024em). Tracking is always positive and grows with size.
- **Spacing**: base unit 6px (`--spacing`), `p-panel` 25px, `gap-element` 20px, `gap-1` 6px gutter.
- **Radius**: `rounded-none` panels, `rounded-button` 5px, `rounded-pill` 9999px (pill tags only).
- **Focus**: every focusable element gets a 2px outline in the text color of the surrounding surface
  (`--surface-ink`, set by `Panel`; the canvas default is `--ink`). That color is at least 4.5:1 on its
  panel, so the ring meets the 3:1 non-text rule even around a filled primary button. `tokens.test.ts` checks every tone in both themes.
- **Rail**: the colonnade is 240px wide (`grid-cols-[240px_...]`), guarded by a test. Not a rem multiple.
- **Padding exceptions**: panels use 25px; the stylobate band (`py-2`) and the cella (`p-1`, it holds a terminal) are deliberate exceptions.
- **Theme persistence**: the choice is kept in `localStorage["agiorgios.theme"]` (fallback `prefers-color-scheme`, then Marble) and applied before the first render (`src/lib/theme.ts`). Moving it into the Rust store is a later option.
- **Terminal**: `src/lib/terminalTheme.ts` is the xterm theme; terminals stay dark in both themes.

## Components (`src/components/ui`)

- `Button`: `primary` (ink fill, canvas text) and `ghost` (text only, underline on hover).
- `PillTag`: bold uppercase micro-label with a 1px outline; the only pill shape.
- `Panel`: full-bleed tile with a `tone` (crimson, gold, steel, marble, obsidian, terminal); `as` picks the element.
- `Divider`: Greek-key (meander) SVG line, decorative.
- `EmptyState`: meander plus one sentence. Meanders appear only as dividers and in empty states.

## Layout metaphor (`src/features/shell`)

| Region    | Element                  | Role                                       | Tone       |
| --------- | ------------------------ | ------------------------------------------ | ---------- |
| Pediment  | top bar                  | app name, stage tag, workspace, theme      | crimson    |
| Colonnade | left rail                | workspaces, the vertical rhythm of columns | steel      |
| Frieze    | tile row above the cella | session tiles (metopes)                    | gold/steel |
| Cella     | main area                | the terminals                              | terminal   |
| Stylobate | bottom band              | status                                     | gold       |

## Naming

Code keeps the domain terms from `CONTEXT-MAP.md` (Workspace, Session, Pane). Temple names are
layout region names only. God-flavored wording (for example Workspaces as "pantheons") may appear
solely as optional pt-BR copy in `src/lib/i18n`, never in identifiers.

## Do / don't

- Do use `Panel` tones for emphasis; don't add borders, shadows or tinted text for it.
- Do keep text pure black or white; don't use grey text. Use scale or weight (rarely) instead.
- Do add every user-facing string to `src/lib/i18n/pt-BR.ts`; don't inline strings in components.
- Do keep keyboard access and visible focus; don't remove outlines.
- Don't use the meander as a background fill, border-image or ornament elsewhere; no columns, statues or clip-art.
- Don't use negative letter-spacing or sizes outside the 15/18/23/35 scale.
