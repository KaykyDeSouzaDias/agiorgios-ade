import type { ITheme } from "@xterm/xterm";

/** Terminals always render on a dark surface (Nox palette), in both app themes. */
export const terminalTheme: ITheme = {
  background: "#0a0a0b",
  foreground: "#f1ede4",
  cursor: "#e3b23c",
  cursorAccent: "#0a0a0b",
  selectionBackground: "#3b4757",
  black: "#0a0a0b",
  red: "#e5484d",
  green: "#6fbf73",
  yellow: "#e3b23c",
  blue: "#7fa6d6",
  magenta: "#c98bb9",
  cyan: "#7cc4c4",
  white: "#f1ede4",
  brightBlack: "#5f6773",
  brightRed: "#ff6b70",
  brightGreen: "#8fd694",
  brightYellow: "#f2c75c",
  brightBlue: "#a7c4e8",
  brightMagenta: "#dfaed2",
  brightCyan: "#a2dada",
  brightWhite: "#ffffff",
};
