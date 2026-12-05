import { describe, expect, it } from "vitest";
import type { StoreError } from "./store";
import { describeStoreError } from "./storeErrors";

describe("describeStoreError", () => {
  it.each<[StoreError, string]>([
    [{ kind: "io", message: "denied" }, "Falha ao acessar o disco: denied"],
    [{ kind: "corrupt", message: "x", backupPath: "C:\\b" }, "guardada em C:\\b"],
    [{ kind: "unsupportedVersion", found: 9, supported: 2 }, "versão mais nova do app (9)"],
    [{ kind: "notFound", entity: "session", id: "1" }, "Não encontrado: session"],
    [{ kind: "validation", field: "name", message: "must not be empty" }, "Valor inválido em name"],
    [{ kind: "branchTaken", sessionId: "s" }, "já tem uma sessão"],
    [{ kind: "workspaceNotEmpty", sessionCount: 2 }, "2 sessão(ões)"],
  ])("explains %j", (error, text) => {
    expect(describeStoreError(error)).toContain(text);
  });
});
