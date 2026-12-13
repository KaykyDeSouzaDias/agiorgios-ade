import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Tooltip } from "./tooltip";

describe("Tooltip", () => {
  it("is closed until the trigger gets focus, then shows its text", async () => {
    render(
      <Tooltip content="Guardar sessão">
        <button type="button">ok</button>
      </Tooltip>,
    );
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.focus(screen.getByRole("button", { name: "ok" }));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Guardar sessão");
  });

  it("shows a keyboard shortcut as a mono badge", async () => {
    render(
      <Tooltip content="Fechar" shortcut="Ctrl+W">
        <button type="button">x</button>
      </Tooltip>,
    );
    fireEvent.focus(screen.getByRole("button"));
    const tip = await screen.findByRole("tooltip");
    expect(tip).toHaveTextContent("Ctrl+W");
  });

  it("describes the trigger while open and closes on Escape", async () => {
    render(
      <Tooltip content="Dica">
        <button type="button">t</button>
      </Tooltip>,
    );
    const button = screen.getByRole("button");
    fireEvent.focus(button);
    await screen.findByRole("tooltip");
    expect(button).toHaveAttribute("aria-describedby");
    fireEvent.keyDown(button, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
