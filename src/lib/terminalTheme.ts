import type { ITheme } from "@xterm/xterm";

/** Terminals render on True Black with Cloud White text and the red brand accent for the cursor. */
export const terminalTheme: ITheme = {
  background: "#000000",
  foreground: "#fafafa",
  cursor: "#ef4444",
  cursorAccent: "#000000",
  selectionBackground: "#464646",
  black: "#000000",
  red: "#ef4444",
  green: "#3fb950",
  yellow: "#ffb931",
  blue: "#7fa6d6",
  magenta: "#c98bb9",
  cyan: "#7cc4c4",
  white: "#e5e5e5",
  brightBlack: "#8a8a8a",
  brightRed: "#ff6b70",
  brightGreen: "#6fd67a",
  brightYellow: "#ffd166",
  brightBlue: "#a7c4e8",
  brightMagenta: "#dfaed2",
  brightCyan: "#a2dada",
  brightWhite: "#ffffff",
};
