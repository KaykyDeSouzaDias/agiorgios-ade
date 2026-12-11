# Design system: Graphite Red

A dark, precise workspace: layered near-black surfaces, 1px graphite borders, Inter and JetBrains Mono,
and red as the brand accent. Designed in Google Stitch. Decision record:
[ADR 0011](adr/0011-graphite-red-design-system.md). Tokens live in `src/index.css`; primitives in
`src/components/ui`; strings in `src/lib/i18n`.

## Principles

- **One dark theme.** No light mode for now.
- **Flush frame, one card.** The title bar, rail and status bar are flush with the window and separated by
  1px `edge` borders. The work area is the only card (10px radius, 1px `edge` border) with 8px of canvas
  around it. Depth comes from surface layering (`void` → `canvas` → `surface`) and borders, not shadows;
  the single shadow is for modals and raised controls.
- **Red with restraint.** `primary` and `signal` mark the brand, active state and key highlights.
  The main action is Paper White, not red.
- **Compact and technical.** 8px unit, dense controls, `font-mono` for anything the user may copy
  (terminals, diffs, branches, worktree paths).
- **Portuguese, direct.** All copy is pt-BR and keeps the product glossary (Workspace, Sessão ativa/guardada,
  Worktree, Branch base, Pane, Terminal de git, Commit WIP, Comando de preparação, Limpeza de pastas).

## Tokens

| Token (`bg-*`, `text-*`, `border-*`) | Value                             | Use                                                    |
| ------------------------------------ | --------------------------------- | ------------------------------------------------------ |
| `void`                               | `#000000`                         | terminals, session strip                               |
| `canvas`                             | `#0a0a0a`                         | app background, workspace rail                         |
| `surface`                            | `#171717`                         | header, status bar, cards, secondary buttons           |
| `edge`                               | `#262626`                         | 1px borders between regions and around cards           |
| `edge-strong`                        | `#464646`                         | selected or hovered borders                            |
| `ink`                                | `#fafafa`                         | primary text                                           |
| `fog`                                | `#a1a1a1`                         | secondary text (AA on every surface)                   |
| `ash`                                | `#737373`                         | disabled or decorative only; below AA, never for text  |
| `paper` / `on-paper`                 | `#e5e5e5` / `#171717`             | main action button                                     |
| `primary` / `on-primary`             | `#b91c1c` / `#fafafa`             | brand fills                                            |
| `signal`                             | `#ef4444`                         | links, active icons and indicators, focus of attention |
| `ok` / `warn` / `danger`             | `#3fb950` / `#ffb931` / `#ef4444` | status (diff A/M/D, clean/dirty, errors)               |

`src/lib/tokens.test.ts` fails if a token change breaks contrast: AAA for `ink`, AA for `fog`, `signal`,
`primary` and `paper` pairs, and 3:1 for the focus ring.

- **Type** (Inter, tracking 0 unless noted): `text-micro` 10/700 uppercase labels, `text-caption` 12,
  `text-nav` 14/500, `text-body` 16, `text-subheading` 20/500, `text-feature` 24/600,
  `text-section` 36/500 (−0.5px), `text-display` 60/500 (−1.5px), `text-mono` 13 (JetBrains Mono).
- **Spacing**: `--spacing` is 8px, so `p-1` = 8, `p-2` = 16, `p-3` = 24, `p-4` = 32. Rail: 240px, guarded by a test.
- **Radius**: `rounded-sm` 4, `rounded-button` 8, `rounded-card` 10 (panels, modals, inputs), `rounded-badge` 20, `rounded-pill`.
- **Shadow**: `shadow-raised` (`0 4px 4px rgba(0,0,0,.25)`) only on modals and raised controls.
- **Motion**: 100ms ease-out on hover, focus and tab changes; progress steps 200ms linear. All of it is
  disabled under `prefers-reduced-motion: reduce` (global rule in `index.css`).
- **Focus**: every focusable element gets a 2px `ink` outline with 2px offset. Do not remove outlines.
- **Scrollbar**: scroll containers (the work area, the session tabs) use `scrollbar-minimal`: 6px, no track or
  arrows, a rounded `edge-strong` thumb that turns `fog` on hover. The work area scrolls vertically only.
- **Terminal**: `src/lib/terminalTheme.ts` is the xterm theme (True Black, Cloud White, red cursor).

## Components (`src/components/ui`)

- `Button`: `primary` (Paper White), `secondary` (surface + edge), `brand` (red), `ghost` (text only), `icon` (round 32px), `chrome` (square 32px, for window controls and toolbars) and `nav` (full-width rail item, red outline when `aria-current="page"`); icon-only buttons need an `aria-label`. 32px high. A disabled `primary` is muted (canvas fill, `fog` text, edge border), not Paper White. Icons come from `lucide-react`.
- `PillTag`: small caption-size pill with a 1px outline; `neutral` (stage badge) or `brand` (red).
- `Panel`: a surface (`void`, `canvas` or `surface`) with `p-2` padding; `flush` drops the padding and `card` adds the 1px `edge` border and `rounded-card`. Borders between flush panels are set by the layout.
- `EmptyState`: one quiet sentence in `fog`.

Still to build, with the first feature that needs them: tabs (session strip), modal (standard and alert),
selectable table (cleanup list). The strip's tablist is an empty container until sessions exist.

## Layout (`src/features/shell`)

| Region        | Element                  | Role                                                                                 | Surface   |
| ------------- | ------------------------ | ------------------------------------------------------------------------------------ | --------- |
| Title bar     | top, flush               | brand dot and name, window controls (minimize, maximize, close)                      | `surface` |
| Rail          | left, 240px, flush       | Início, workspaces with "+", Nova sessão; collapsible                                | `surface` |
| Work card     | main, 8px from the edges | session strip on top, then the work area (terminals, diff, home)                     | `void`    |
| Session strip | top of the card          | 40px bar: rail toggle (40px), then session tabs; filled dot = active, hollow = saved | `surface` |
| Status bar    | bottom, flush            | `ok` dot, "Pronto · N terminais · 190 MB"; "Local-first · Git manual"                | `surface` |

The window is frameless (`decorations: false`): the title bar draws the controls through the typed
wrappers in `src/lib/appWindow.ts` and is a drag region (`data-tauri-drag-region`). The matching
permissions are in `src-tauri/capabilities/default.json`. The rail toggle in the session strip collapses
the rail so the card takes the full width; it is not persisted yet. Controls are on the 8px grid
(32px square, `px-2 py-1` bars) rather than the 4px steps of the Stitch export.

**Home, no workspace open** (`NoWorkspace`, in `src/features/workspaces`): Início is the current page in
the rail; the card shows Saint George as ASCII art (white with red accents, pinned to the top; the text
lives in `georgeAscii.ts`, `⟦ ⟧` marks the red runs; it never scrolls, a narrow window crops it evenly on both sides), the eyebrow "Início · Local-first", the `text-section`
title "Nenhum workspace aberto", a `fog` explanation, "Novo workspace", and three `InsightCard`s (disk,
sessions, Git control). The create buttons stay disabled until the create-workspace flow exists.

**Rail, open workspace** (`WorkspaceRail`, `SessionLinks`): the open workspace stays outlined in red whether its own
page or one of its sessions is showing, with its session count in mono on the right. Its sessions are listed
underneath (filled dot = active, hollow = saved; "Nenhuma sessão ainda." when there are none) so the user can jump
to a session, or click the workspace to go back to its page. Only the open workspace is expanded. A pencil next to
each workspace opens the edit dialog.

**Workspace page** (`WorkspaceHome`, in `src/features/workspaces`): no terminals, those live only inside a session.
Header (name, rule pill, open-session pill, "Nova sessão"), three insight cards, the activity chart and the repo
presets with a "Configurar" button. Cards without a data source yet show "—" and the chart draws only its axes;
real data is tracked in issue #9.

**New session** (`NewSessionModal`, in `src/features/sessions`): a standard modal opened from the rail, the workspace
page or a repo card ("Abrir sessão →" preselects that repo). Repository (workspace presets, or "Outra pasta…" with an
optional "save as preset"), branch source (new branch typed, or an existing one picked), the base branch (the one the
repo folder is on; it is pulled with `--ff-only`), an optional session name (defaults to the branch) and a preview of
the worktree path. A branch that already exists, or already has a session in that repo, is refused as you type; a
failed pull offers "Abrir com a base local". The initial terminals (Claude, shell) arrive with the session screen.

**Session screen** (`SessionPage`, in `src/features/sessions`): a header (`text-feature` name, status pill, repo, `⎇ branch` in
`signal`, worktree path in mono; "Esconder/Mostrar diff" and a red "Guardar sessão"), then the terminals as dockable panels (`PaneDock`, dockview): Claude Code on top and the git shell below at first; each terminal is its own card (status dot, uppercase label, "PTY #n"); cards are 8px apart (the dockview theme `gap`); "Terminal na worktree" and "Terminal no repositório" in the header add an extra plain terminal (closable with the X on its card) in the session folder or in the repo folder; the user drags a card by its header to the edge of another to place it beside or above it, and drags the line between two cards to resize them. Cards are never stacked as tabs: a drop on the middle of a card is refused, and the arrangement is remembered per session (`dockLayout.ts`). The window sets `dragDropEnabled: false` in `tauri.conf.json`: with Tauri's native file drop on, WebView2 swallows HTML5 drag and drop and tabs cannot be dragged. The live read-only diff (`src/features/diff`) starts closed; "Mostrar diff" opens a card on the right (up to 440px): "Alterações não commitadas · somente leitura · ao vivo", the "Abrir no VS Code →" link, changed files with A/M/D/R letters and +/− counts, and the selected file's hunks. The strip above
shows one tab per session the user opened, from any workspace, the open one marked by a red top border: a tab opens when the
session is picked and stays while the user visits Início or a workspace page; its X closes only the tab. The open tabs and the
selected session are remembered between runs of the app (`tabsStorage.ts`, session ids only), and the selected one reopens in its
workspace. The status bar shows the real terminal count and the memory of the app and its child processes.
"Guardar sessão" opens the save dialog: how many changes go into the `wip: <name>` commit, the git-ignored files
that go with the folder (the user must accept losing them), then the terminals close, the folder is removed and the
branch stays. While Save runs the session's terminals are held (they are not restarted in the folder being removed). If the folder is no longer a worktree but still holds files the app will not delete (a crash dump, for example), the dialog names them and "Abrir pasta" opens the folder in the file manager so the user can delete them and save again. A saved session shows its branch, base, repo and conversation count with "Retomar sessão" (recreates the
worktree at the same path, runs the preset's preparation command, reopens the terminals) and "Excluir sessão" (an alert
dialog: only the record goes, the branch stays). Delete is offered for saved sessions only, so a folder is never
removed by it.

**Mosaic "Todas"** (`MosaicPage`, in `src/features/mosaic`): the first tab of the strip ("Todas (N panes)") and the
first link under the open workspace in the rail, shown only while terminals run. One dockable panel per running terminal of every
active session (Claude and the git shell), laid out in two columns at first and then moved and resized by the user like the
panels of a session (dockview; the arrangement is remembered). Each panel's tab says the session and the kind, and the line
under it ("⎇ branch") opens that session. The header counts "N / 10 panes recomendados" and turns `warn` past 10. Sessions whose
terminals were not started in this run are counted in a note, not started. The approval card of the design is out of the
MVP for now.

**Cleanup** (`CleanupModal`, in `src/features/cleanup`): "Limpeza de pastas" at the bottom of the rail opens a wide
dialog with a selectable table of every active session's folder: session and branch, size, state ("limpa" or "N
alterações: vira commit WIP"), pushed or not, and days idle. It pre-selects rows that are clean, pushed and idle for 3
days or more; the footer sums "N selecionadas · X MB a liberar" and "Guardar selecionadas" saves them one by one (the
same Save as the single dialog: terminals closed, WIP commit, folder removed, branch kept). Rows with git-ignored files
need one checkbox accepting their loss; a row that fails stays with its message. It reads git only, nothing is fetched.

## Naming

Code keeps the domain terms from `CONTEXT-MAP.md` (Workspace, Session, Pane). Layout regions are
described by what they are (title bar, rail, work card, session strip, status bar).

## Do / don't

- Do use 1px `edge` borders and surface layering for structure; don't add shadows to cards or panels.
- Don't use meanders or temple clip-art; the Saint George ASCII art on the home screen is the one illustration.
- Do keep red for brand and active state; don't use it for every button.
- Do add every user-facing string to `src/lib/i18n/pt-BR.ts`; don't inline strings in components.
- Do use `font-mono` for terminals, diffs, branches and paths.
- Don't use `ash` for text; don't invent radii, sizes or colors outside the tokens.
