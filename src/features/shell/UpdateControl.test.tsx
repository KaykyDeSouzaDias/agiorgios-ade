import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UpdateControl } from "./UpdateControl";

const updater = vi.hoisted(() => ({ checkForUpdate: vi.fn() }));
vi.mock("@/lib/updater", () => updater);

const check = () => fireEvent.click(screen.getByRole("button", { name: "Verificar atualizações" }));

describe("UpdateControl", () => {
  beforeEach(() => {
    updater.checkForUpdate.mockReset();
  });

  it("does not check on its own", () => {
    render(<UpdateControl />);
    expect(updater.checkForUpdate).not.toHaveBeenCalled();
  });

  it("says when the app is up to date", async () => {
    updater.checkForUpdate.mockResolvedValue(null);
    render(<UpdateControl />);
    check();
    expect(await screen.findByRole("status")).toHaveTextContent("mais recente");
  });

  it("reports a failed check", async () => {
    updater.checkForUpdate.mockRejectedValue(new Error("offline"));
    render(<UpdateControl />);
    check();
    expect(await screen.findByRole("status")).toHaveTextContent("Não foi possível");
  });

  it("asks before installing, warning that terminals close", async () => {
    const install = vi.fn().mockResolvedValue(undefined);
    updater.checkForUpdate.mockResolvedValue({ version: "0.2.0", notes: "Fixes", install });
    render(<UpdateControl />);
    check();
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("0.2.0");
    expect(dialog).toHaveTextContent("fecha o Agiorgios");
    expect(dialog).toHaveTextContent("Fixes");
    expect(install).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Instalar e reiniciar" }));
    expect(install).toHaveBeenCalledOnce();
  });

  it("cancels without installing", async () => {
    const install = vi.fn();
    updater.checkForUpdate.mockResolvedValue({ version: "0.2.0", notes: null, install });
    render(<UpdateControl />);
    check();
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(install).not.toHaveBeenCalled();
  });

  it("reports a failed install", async () => {
    const install = vi.fn().mockImplementation(() => Promise.reject(new Error("bad signature")));
    updater.checkForUpdate.mockResolvedValue({ version: "0.2.0", notes: null, install });
    render(<UpdateControl />);
    check();
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Instalar e reiniciar" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Não foi possível");
  });
});
