# Design system: Graphite Red V2

A dark workspace on a warm palette: near-black brown surfaces, 1px warm-graphite borders, Inter and
JetBrains Mono, and red as the brand accent and the main action. Designed in Google Stitch
("Agiorgios V2 - Tabs Integradas"). Decision record: [ADR 0012](adr/0012-graphite-red-v2-warm-tabs.md)
(which builds on [ADR 0011](adr/0011-graphite-red-design-system.md)). Tokens live in `src/index.css`;
primitives in `src/components/ui`; strings in `src/lib/i18n`.

## Principles

- **One dark theme.** No light mode for now.
- **Canvas outside, one card inside.** The title bar, rail and status bar sit on the canvas with no borders.
  The work area is the only card (12px radius, 1px `edge` border, `surface`) with 8px of canvas around it,
  and the session tabs are fused to its top edge. Depth comes from surface layering and borders, not
  shadows; the single shadow is for modals and raised controls.
- **Red is the action.** `primary` fills the main action of each screen or dialog (last button on the right);
  `signal` marks links, active icons and focus of attention. Secondary buttons are `edge` with a Steel Border.
- **Compact and technical.** 8px unit, dense controls, `font-mono` for anything the user may copy
  (terminals, diffs, branches, worktree paths).
- **English, direct.** All copy is English by default (pt-BR is a full translation) and keeps the product glossary
  (Workspace, Active/Saved session, Worktree, Base branch, Pane, Git terminal, WIP commit, Preparation command,
  Folder cleanup).

## Tokens

| Token (`bg-*`, `text-*`, `border-*`) | Value                             | Use                                                    |
| ------------------------------------ | --------------------------------- | ------------------------------------------------------ |
| `void`                               | `#14130f`                         | terminals                                              |
| `canvas`                             | `#14130f`                         | app background, rail, title and status bar, tab row    |
| `surface`                            | `#1a1814`                         | the work card, page headers, modals, open tab          |
| `edge`                               | `#272521`                         | 1px borders, secondary buttons, hover fills            |
| `edge-strong`                        | `#3d3a34`                         | selected or hovered borders (Steel Border)             |
| `ink`                                | `#fafafa`                         | primary text                                           |
| `fog`                                | `#a1a1a1`                         | secondary text (AA on every surface)                   |
| `ash`                                | `#737373`                         | disabled or decorative only; below AA, never for text  |
| `paper` / `on-paper`                 | `#e5e5e5` / `#14130f`             | light fill, when a control needs one                   |
| `primary` / `on-primary`             | `#c1121f` / `#fafafa`             | main action, selected outline, active rail icon        |
| `signal`                             | `#ef4444`                         | links, active icons and indicators, focus of attention |
| `ok` / `warn` / `danger`             | `#3fb950` / `#ffb931` / `#ef4444` | status (diff A/M/D, clean/dirty, errors)               |

`src/lib/tokens.test.ts` fails if a token change breaks contrast: AAA for `ink`, AA for `fog`, `signal`,
`primary` and `paper` pairs, and 3:1 for the focus ring.

- **Type** (Inter, tracking 0 unless noted): `text-micro` 10/700 uppercase labels, `text-caption` 12,
  `text-nav` 14/500, `text-body` 16, `text-subheading` 20/500, `text-feature` 24/600,
  `text-section` 36/500 (−0.5px), `text-display` 60/500 (−1.5px), `text-mono` 13 (JetBrains Mono).
- **Spacing**: `--spacing` is 8px, so `p-1` = 8, `p-2` = 16, `p-3` = 24, `p-4` = 32. Rail: 224px, 56px collapsed, guarded by a test.
- **Radius**: `rounded-sm` 6, `rounded-button` 8, `rounded-input` 10, `rounded-card` 12 (cards, modals), `rounded-badge` 20, `rounded-pill`.
- **Shadow**: `shadow-raised` (`0 4px 4px rgba(0,0,0,.25)`) only on modals and raised controls.
- **Motion**: 100ms ease-out on hover, focus and tab changes; progress steps 200ms linear. All of it is
  disabled under `prefers-reduced-motion: reduce` (global rule in `index.css`).
- **Focus**: every focusable element gets a 2px `ink` outline with 2px offset. Do not remove outlines.
- **Scrollbar**: scroll containers (the work area, the session tabs) use `scrollbar-minimal`: 6px, no track or
  arrows, a rounded `edge-strong` thumb that turns `fog` on hover. The work area scrolls vertically only.
- **Terminal**: `src/lib/terminalTheme.ts` is the xterm theme (warm canvas, Cloud White, red cursor).

## Components (`src/components/ui`)

**Convention: always use these components; never hand-roll a button, tag, card, tab, input, switch, tooltip, menu or dialog in a feature.** Each one is our skin over a Radix UI primitive (or a plain element where Radix has none), so keyboard, focus and ARIA behaviour come from Radix and the look comes from the tokens. If a screen needs something the catalogue lacks, add or extend the component here first, with a test, then use it. The catalogue follows the Stitch "Catálogo e Especificação de Componentes".

| Component                                                 | Base                                               | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                                  | `<button>` / `@radix-ui/react-slot`                | `primary`, `secondary`, `brand`, `ghost`, `danger-ghost`, `icon`, `chrome`, `nav`; `loading`, `leftIcon`, `rightIcon`, `asChild`. Hover, press (`scale(.97)`), disabled and busy states built in. Icon-only buttons need an `aria-label` **and** a `Tooltip`.                                                                                                                                                                                     |
| `DropdownMenu*`, `NewTerminalMenu` (split button)         | `react-dropdown-menu`                              | Panel `surface` + `edge`; `DropdownMenuPoint` opens it at a right-click.                                                                                                                                                                                                                                                                                                                                                                          |
| `Card`, `CardHeader`, `CardContent`, `CardFooter`         | `div`                                              | Variants `surface`, `recessed` (default), `interactive`, `highlight`; 12px radius, 1px `edge`.                                                                                                                                                                                                                                                                                                                                                    |
| `Tooltip`                                                 | `react-tooltip`                                    | 250ms delay, optional `shortcut` badge. Mandatory on every icon-only button.                                                                                                                                                                                                                                                                                                                                                                      |
| `Tabs`, `SegmentedTabs*`, `UnderlineTabs*`, `SessionTab*` | `react-tabs`                                       | Segmented pill track, the red underline tabs of a page, and the browser-style strip fused to the work card (`SessionTabs`).                                                                                                                                                                                                                                                                                                                       |
| `Tag`                                                     | `span`                                             | Tones `neutral`, `success`, `warning`, `danger`, `mono`; `dot`, `onRemove`.                                                                                                                                                                                                                                                                                                                                                                       |
| `Input`, `Textarea`, `Field`, `Select`                    | `input`, `textarea`, `react-label`, `react-select` | Shared states: rest `edge-strong`, hover `ash`, focus or open `primary` with a 3px 30% ring, error `danger` with message. Only `border-color` and `box-shadow` transition (no blue flash). Controls carry `data-field`, which drops the global white outline so the red ring is the only focus mark. `Textarea` is `resize-y`, min 68px. `Select` takes `options` and a `placeholder` (the empty value); its panel is `surface` with a red check. |
| `Switch`, `SwitchRow`                                     | `react-switch`                                     | 44×24, red when on.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `Modal`                                                   | `react-dialog`                                     | Focus trap, Escape, focus returned to whoever opened it; `variant="alert"` for destructive confirmations.                                                                                                                                                                                                                                                                                                                                         |
| `SidebarNavItem`                                          | `Button` + `Tooltip`                               | Rail item; folded to 56px it is a centred icon with a tooltip.                                                                                                                                                                                                                                                                                                                                                                                    |
| `Toast`                                                   | `div`                                              | A short notice at the bottom right: `success` is a polite status, `danger` an alert; closes itself after 6s or by its X.                                                                                                                                                                                                                                                                                                                          |
| `Panel`, `EmptyState`                                     | `div`                                              | `Panel` is a layout surface (`void`, `canvas`, `surface`, optional `card`); use `Card` for a bordered content card.                                                                                                                                                                                                                                                                                                                               |

Extra tokens used by the states: `primary-hover` `#d61826`, `primary-hold` `#9e0d18`, `edge-hover` `#302d28`, `edge-press` `#1f1d1a`, `edge-bright` `#5c574e`, `danger-soft` `#f87171`. The focus ring stays the global 2px `ink` outline.

`PageHeader` (`src/features/shell`) is the first row of every page in the work card.

## Layout (`src/features/shell`)

| Region       | Element                   | Role                                                                                        | Surface   |
| ------------ | ------------------------- | ------------------------------------------------------------------------------------------- | --------- |
| Title bar    | top, no border            | brand dot and name (with the open workspace and its rule), window controls                  | `canvas`  |
| Rail         | left, 224px (56px folded) | Início, workspaces with "+", session links, Nova sessão (red), Limpeza de pastas            | `canvas`  |
| Work card    | main, 8px from the edges  | session tabs on top (when there are any), then the page header and the page                 | `surface` |
| Session tabs | top edge of the card      | one tab per opened session (+ "Todas"); the open tab is `surface`, the others `canvas`; "+" | `canvas`  |
| Page header  | first row of every page   | chevron (folds the rail), title, status pill, caption; actions on the right, main one last  | `surface` |
| Status bar   | bottom, no border         | `ok` dot, "Pronto · N terminais · 190 MB"; "Local-first · Git manual"                       | `canvas`  |

The window is frameless (`decorations: false`): the title bar draws the controls through the typed
wrappers in `src/lib/appWindow.ts` and is a drag region (`data-tauri-drag-region`). The matching
permissions are in `src-tauri/capabilities/default.json`. The chevron in `PageHeader` folds the rail to
a 56px icon column (names move to `aria-label` and `title`; the session list is hidden);
the state is not persisted yet. The tab row is not drawn at all while no session is open and no terminal
runs. Controls are on the 8px grid (32px high).

**Home, no workspace open** (`NoWorkspace`, in `src/features/workspaces`): Início is the current page in
the rail; the card shows the page header ("Nenhum workspace aberto", the red "Novo workspace" on the right), then Saint George as ASCII art (white with red accents; the text
lives in `georgeAscii.ts`, `⟦ ⟧` marks the red runs; it never scrolls, a narrow window crops it evenly on both sides), and three `InsightCard`s (disk,
sessions, Git control). The create buttons stay disabled until the create-workspace flow exists.

**Rail, open workspace** (`WorkspaceRail`, `SessionLinks`): the open workspace stays outlined in red whether its own
page or one of its sessions is showing, with its session count in mono on the right. Its sessions are listed
underneath (filled dot = active, hollow = saved; "Nenhuma sessão ainda." when there are none) so the user can jump
to a session, or click the workspace to go back to its page. Only the open workspace is expanded. Right-clicking a workspace opens a menu (Radix dropdown menu, `components/ui/dropdown-menu.tsx`) at the pointer with "Editar", and the workspace page has an "Editar workspace" button.

**Workspace page** (`WorkspaceHome`, in `src/features/workspaces`): no terminals, those live only inside a session.
Page header (name, rule pill, open-session pill, "Nova sessão"), four insight cards, the activity chart, the repo
presets with a "Configurar" button and the Claude Code token table (`src/features/insights`, [ADR 0020](adr/0020-local-usage-insights.md)):
sessions saved in the last 30 days, the size of the active worktrees (with "Revisar pastas" when the cleanup has
something to free), time in agents and time waiting for the user (7 days), the chart of sessions per day, the parallel
peak, the week's local commits and tokens per session and model. A number still loading or unreadable shows "—".

**New session** (`NewSessionModal`, in `src/features/sessions`): a standard modal opened from the rail, the workspace
page or a repo card ("Abrir sessão →" preselects that repo). Repository (workspace presets, or "Outra pasta…" with an
optional "save as preset"), the git-ignored files to copy into the worktree (files marked, folders not, [ADR 0019](adr/0019-copy-ignored-files-into-new-worktrees.md); a path left out is named in the queue and in a toast that stays), branch source (new branch typed, or an existing one picked), the base branch (the one the
repo folder is on; it is pulled with `--ff-only`), an optional session name (defaults to the branch) and a preview of
the worktree path. A branch that already exists, or already has a session in that repo, is refused as you type; a
failed pull offers "Abrir com a base local". "Criar sessão" closes the dialog at once and hands the pull and the worktree
to the session queue (the one Save uses), so the user keeps working: the workspace lists the session with a spinner until it
exists, a second request for the same repo and branch is refused, and the new session joins the rail without taking the user
away from the open page. The bell offers "Abrir sessão" when it is done and, when it failed, the reason with "Revisar e
tentar de novo" (reopens the dialog filled in) and, after a failed pull, "Abrir com a base local". The initial terminals
(Claude, shell) start with the session screen.

**Session screen** (`SessionPage`, in `src/features/sessions`): a page header (name, status pill; repo, `⎇ branch` in
`signal` and the worktree path in mono; a "Novo terminal" split button and an icon-only red "Guardar sessão" with a tooltip), then underline tabs "Terminais · N panes" and "Alterações", the first showing the terminals as dockable panels (`PaneDock`, dockview): Claude Code on top and the git shell below at first; terminals sit flush against each other and the card edges, with a 1px `edge` line (the colour of the card border) only where two of them touch; no outer border, no radius; the card header shows a status dot, the title ("Claude Code", or "Shell (Worktree)" / "Shell (Repositório)"), `--resume <id>` beside the title when the terminal runs a Claude Code conversation, and the number "#n" on the right; the "Novo terminal" button opens a plain terminal in the session folder, and its arrow offers the session folder or the repo folder (an extra terminal is closable with the X on its card). Any terminal that starts Claude Code shows its `--resume` id and the id is kept in the session's `conversations`, so Save keeps it; the user drags a card by its header to the edge of another to place it beside or above it, and drags the line between two cards to resize them. Cards are never stacked as tabs: a drop on the middle of a card is refused, and the arrangement is remembered per session (`dockLayout.ts`). The page header wraps: title and caption truncate, and when the actions no longer fit beside them (a long name or a narrow window) they drop to a second line at the left, so they are never pushed out of reach. The dock keeps a minimum width of 40rem and scrolls sideways below it. The window sets `dragDropEnabled: false` in `tauri.conf.json`: with Tauri's native file drop on, WebView2 swallows HTML5 drag and drop and tabs cannot be dragged. The live read-only diff (`src/features/diff`) fills the "Alterações" tab: "Alterações não commitadas · somente leitura · ao vivo", the "Abrir no VS Code →" link, changed files with A/M/D/R letters and +/− counts, and the selected file's hunks. The strip above
shows one tab per session the user opened, from any workspace, the open one marked by a red top border: a tab opens when the
session is picked and stays while the user visits Início or a workspace page; its X closes only the tab. The open tabs and the
selected session are remembered between runs of the app (`tabsStorage.ts`, session ids only), and the selected one reopens in its
workspace. The status bar shows the real terminal count and the memory of the app and its child processes.
"Guardar sessão" opens the save dialog: how many changes go into the `wip: <name>` commit and the git-ignored files
that go with the folder (the user must accept losing them). Confirming closes the dialog and the session's tab and hands the work to the **session queue** (`src/features/sessions/queue.ts`), which runs one job at a time in the background: the terminals close, the folder is removed and the
branch stays. The session stays in the rail with a lock and cannot be opened until its save ends. A bell beside the window controls (`QueueBell`) shows the queue (waiting, saving or creating, saved or created, failed with the reason, and an "Open folder" button when files are left that the app will not delete) and a badge for what is running or unread; when a job ends a toast (`Toast`, `QueueToasts`) says so. A failed save unlocks the session. The queue lives in memory, so closing the window while jobs are waiting or running (our X, Alt+F4, the taskbar) is held by `CloseGuard` and a dialog asks before interrupting them. While Save runs the session's terminals are held (they are not restarted in the folder being removed). If the folder is no longer a worktree but still holds files the app will not delete (a crash dump, for example), the dialog names them and "Abrir pasta" opens the folder in the file manager so the user can delete them and save again. A saved session shows its branch, base, repo and conversation count with "Retomar sessão" (recreates the
worktree at the same path, runs the preset's preparation command, reopens the terminals: Claude, the git shell and every extra terminal the session had, each in its folder with its `--resume` conversation and in the arrangement the user left; Save records them in the session as `panes` and `layout`, and finds the conversation of a terminal where `claude` was typed by hand from Claude's transcripts, [ADR 0014](adr/0014-save-the-terminals-and-their-layout.md)) and "Excluir sessão" (an alert
dialog: only the record goes, the branch stays). Delete is offered for saved sessions only, so a folder is never
removed by it.

**Conversations** (`ConversationLinks`, `ConversationPage`, in `src/features/conversations`): "Conversas" sits in the rail above the
workspaces, outside any of them, with its own "+" (it opens the native folder picker; the name defaults to the folder's name) and
the list of conversations. A conversation is Claude Code and a shell in a plain folder, with no git ([ADR 0017](adr/0017-conversations-outside-workspaces.md)):
it opens as a tab in the same strip as the sessions (a chat icon instead of the status dot), shows its folder in the header, and has
"Novo terminal" (a plain terminal in the folder) and an icon-only delete button. There is no Save, Resume or cleanup: its terminals
and arrangement are autosaved like a session's, so reopening it restores them; closing the tab keeps the terminals running; "Excluir
conversa" (an alert dialog) closes them and removes only the record, never the folder. When the folder turns into a git repository
(asked when the conversation opens and whenever the window regains focus, by conversation id, read-only: `conversation_git_state`) a banner
under the header says so (repository root, whether it has commits or changes) and suggests working in a session; "Agora não" is remembered
in the record, and "Mover para uma sessão" opens `ConvertModal`: the workspace, the base branch (the repository's current one), the new branch
and an optional session name, the worktree path, a note that uncommitted and untracked changes move with it and the folder goes back to its
last commit, and the git-ignored files that stay behind in the original folder. A repository with no commit shows a switch for an empty
initial commit on its branch instead of the base picker; nothing moves without it. The whole repository moves, even when the conversation
sits in a subfolder: the session keeps that `subdir` and its terminals open there again. The terminals close, git creates the branch and
the worktree and moves the changes through its stash (`conversation_convert`), then one write swaps the conversation record for a session
that carries its terminals, layout and Claude ids (`store_convert_conversation`) and the new session opens. If the changes cannot be
applied in the worktree they stay in a named git stash and the dialog says so.

**Mosaic "Todas"** (`MosaicPage`, in `src/features/mosaic`): the first tab of the strip ("Todas (N panes)") and the
first link under the open workspace in the rail, shown only while terminals run. One dockable panel per running terminal of every
active session (Claude and the git shell) and of every open conversation (Claude and its shell, titled by the conversation, with its folder under the tab), laid out in two columns at first and then moved and resized by the user like the
panels of a session (dockview; the arrangement is remembered). Each panel's tab says the session and the kind, and the line
under it ("⎇ branch", or the folder of a conversation) opens that session or conversation. The header counts "N / 10 panes recomendados" and turns `warn` past 10. Sessions whose
terminals were not started in this run are counted in a note, not started. The approval card of the design is out of the
MVP for now.

**Cleanup** (`CleanupModal`, in `src/features/cleanup`): "Limpeza de pastas" at the bottom of the rail opens a wide
dialog with a selectable table of every active session's folder: session and branch, size, state ("limpa" or "N
alterações: vira commit WIP"), pushed or not, and days idle. It pre-selects rows that are clean, pushed and idle for 3
days or more; the footer sums "N selecionadas · X MB a liberar" and "Guardar selecionadas" hands them to the same save queue as the single dialog (terminals closed, WIP commit, folder removed, branch kept) and closes; progress is in the bell. Rows with git-ignored files
need one checkbox accepting their loss; a row that fails stays with its message. It reads git only, nothing is fetched.

**Job status** (`StatusDot`, `JobDot`): the dot of a session tells what its terminals are doing, in the tabs, the
rail, the workspace row (while it is closed) and each terminal's card header (which also says it in words).
Working: `warn`, pulsing. Needs you: `signal`, pulsing, with a ring. Finished and not seen: `ok` with a ring.
Failed: `danger` with a ring. With nothing to tell it is the plain session dot (filled = active, hollow = saved);
a conversation shows its chat icon instead. Every state also has a title and screen-reader text. A tab with a result
not seen yet (finished or failed) also blinks as a whole (`tab-news-done`, `tab-news-failed` in `index.css`); with
reduced motion it stays tinted.

## Naming

Code keeps the domain terms from `CONTEXT-MAP.md` (Workspace, Session, Pane). Layout regions are
described by what they are (title bar, rail, work card, session tabs, status bar).

## Do / don't

- Do use 1px `edge` borders and surface layering for structure; don't add shadows to cards or panels.
- Don't use meanders or temple clip-art; the Saint George ASCII art on the home screen is the one illustration.
- Do keep red for brand and active state; don't use it for every button.
- Do add every user-facing string to `src/lib/i18n/en.ts` (and its `pt-BR.ts` translation); don't inline strings in components.
- Do use `font-mono` for terminals, diffs, branches and paths.
- Don't use `ash` for text; don't invent radii, sizes or colors outside the tokens.
