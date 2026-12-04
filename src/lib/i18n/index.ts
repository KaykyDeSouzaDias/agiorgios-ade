import { ptBR, type MessageKey } from "./pt-BR";

export type { MessageKey };

type Params = Record<string, string | number>;

/** Fills `{name}` placeholders. Unknown placeholders are left as written. */
export function interpolate(message: string, params: Params): string {
  return message.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

/** Looks up a pt-BR message by typed key. */
export function t(key: MessageKey, params?: Params): string {
  const message: string = ptBR[key];
  return params ? interpolate(message, params) : message;
}
