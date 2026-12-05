import { describe, expect, it } from "vitest";
import { folderName, slugPreview } from "./slug";

describe("slugPreview", () => {
  it.each([
    ["Clientes", "clientes"],
    ["Meu Trabalho", "meu-trabalho"],
    ["a/b\\c", "a-b-c"],
    ["  --x--  ", "x"],
    ["", "_"],
    ["???", "_"],
  ])("turns %j into %j", (name, slug) => {
    expect(slugPreview(name)).toBe(slug);
  });
});

describe("folderName", () => {
  it("takes the last folder with either separator and ignores a trailing one", () => {
    expect(folderName("C:\\repos\\portal-cliente")).toBe("portal-cliente");
    expect(folderName("/home/me/api/")).toBe("api");
    expect(folderName("solo")).toBe("solo");
  });
});
