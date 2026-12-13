# 0013: Components are our own skins over Radix UI

Status: Accepted
Date: 2026-12-13
Supersedes: the "shadcn/ui" part of [0001](0001-stack.md)

## Context

shadcn/ui was never installed: the app grew hand-written components (`Button`, `Modal`, `Field`, `PillTag`)
and, later, Radix's dropdown menu. Behaviour that is easy to get wrong (focus trap, keyboard navigation,
roving tabindex, tooltips, ARIA) was written by hand in some places and missing in others. The maintainer
specified a full catalogue in Google Stitch ("Agiorgios V2 - Catálogo e Especificação de Componentes").

## Decision

1. **Radix UI primitives are the base.** Dialog, dropdown menu, tabs, switch, tooltip and label come from
   `@radix-ui/react-*`; Button uses `react-slot` for `asChild`. We style them with the design tokens and
   `class-variance-authority`, and own the wrapper in `src/components/ui`.
2. **The catalogue is mandatory.** Features compose `Button`, `Card`, `Tag`, `Tabs`, `Input`/`Field`,
   `Switch`, `Tooltip`, `DropdownMenu`, `Modal` and `SidebarNavItem`; they do not re-style raw elements.
   Missing a variant is a reason to extend the catalogue, with a test, not to bypass it.
3. **Every icon-only button has an `aria-label` and a `Tooltip`.**
4. `PillTag` became `Tag` (tones `neutral`, `success`, `warning`, `danger`, `mono`); `Modal` keeps its API but
   runs on Radix Dialog; `Field` is a Radix label over `Input`.

## Consequences

- Better keyboard and screen-reader behaviour for free, and one place to change a look.
- Radix tabs activate on pointer down, not click, so tests use `fireEvent.mouseDown` on a tab.
- Radix returns focus only to a `Trigger`; `Modal` has none, so it remembers the opener itself.
- `knip` ignores unused exports under `src/components/ui`: the catalogue may hold components no screen uses yet.
