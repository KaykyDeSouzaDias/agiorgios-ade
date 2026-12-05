/** pt-BR dictionary: the only place user-facing strings live. Keys are typed; see `t()`. */
export const ptBR = {
  "app.name": "Agiorgios",
  "shell.titlebar.controls": "Controles da janela",
  "shell.titlebar.minimize": "Minimizar janela",
  "shell.titlebar.maximize": "Maximizar janela",
  "shell.titlebar.close": "Fechar janela",
  "shell.rail.label": "Workspaces",
  "shell.rail.home": "Início",
  "shell.rail.empty": "Nenhum workspace ainda.",
  "shell.rail.newWorkspace": "Novo workspace",
  "shell.rail.newSession": "Nova sessão",
  "shell.sessions.label": "Sessões do workspace",
  "shell.sessions.toggleRail": "Minimizar ou maximizar menu lateral",
  "shell.status.ready": "Pronto · {count} terminais · 190 MB",
  "shell.status.principles": "Local-first · Git manual",
  "workspaces.none.art": "Arte ASCII de São Jorge",
  "workspaces.none.eyebrow": "Início · Local-first",
  "workspaces.none.title": "Nenhum workspace aberto",
  "workspaces.none.body":
    "Crie um workspace para cadastrar seus repositórios, definir a regra dos agentes e abrir sessões em worktrees isoladas.",
  "workspaces.none.create": "Novo workspace",
  "workspaces.insight.disk.label": "Worktrees e disco",
  "workspaces.insight.disk.value": "0 MB",
  "workspaces.insight.disk.text":
    "Nenhuma pasta ativa. Pastas guardadas liberam espaço sem perder a conversa.",
  "workspaces.insight.sessions.label": "Sessões e agentes",
  "workspaces.insight.sessions.value": "0 ativas",
  "workspaces.insight.sessions.text":
    "Claude Code, Codex e shell git rodam isolados por branch em cada sessão.",
  "workspaces.insight.git.label": "Controle Git",
  "workspaces.insight.git.value": "100% manual",
  "workspaces.insight.git.text":
    "Sem merge ou push automático. Tudo fica na sua máquina, sem conta ou nuvem.",
} as const;

export type MessageKey = keyof typeof ptBR;
