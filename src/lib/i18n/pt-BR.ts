/** pt-BR dictionary: the only place user-facing strings live. Keys are typed; see `t()`. */
export const ptBR = {
  "app.name": "Agiorgios",
  "app.stage": "pré-alfa",
  "shell.pediment.workspace": "Nenhum workspace aberto",
  "shell.colonnade.label": "Workspaces",
  "shell.colonnade.empty": "Nenhum workspace ainda.",
  "shell.colonnade.newSession": "Nova sessão",
  "shell.frieze.label": "Sessões",
  "shell.frieze.empty": "Nenhuma sessão ainda.",
  "shell.cella.label": "Terminal",
  "shell.stylobate.status": "Pronto",
  "theme.toggle.toNox": "Tema escuro (Nox)",
  "theme.toggle.toMarble": "Tema claro (Marble)",
} as const;

export type MessageKey = keyof typeof ptBR;
