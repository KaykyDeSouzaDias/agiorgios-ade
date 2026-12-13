import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPoint,
  DropdownMenuTrigger,
} from "./dropdown-menu";

function Menu({ onA = vi.fn(), onB = vi.fn() }: { onA?: () => void; onB?: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>Abrir</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={onA}>Primeiro</DropdownMenuItem>
        <DropdownMenuItem onSelect={onB} disabled>
          Segundo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const open = () =>
  fireEvent.pointerDown(screen.getByRole("button", { name: "Abrir" }), {
    button: 0,
    ctrlKey: false,
  });

describe("DropdownMenu", () => {
  it("is closed until the trigger is pressed", () => {
    render(<Menu />);
    expect(screen.queryByRole("menu")).toBeNull();
    open();
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getAllByRole("menuitem")).toHaveLength(2);
  });

  it("the panel is a bordered surface", () => {
    render(<Menu />);
    open();
    expect(screen.getByRole("menu")).toHaveClass("bg-surface", "border-edge", "rounded-button");
  });

  it("selecting an item runs it and closes the menu", () => {
    const onA = vi.fn();
    render(<Menu onA={onA} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Primeiro" }));
    expect(onA).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("a disabled item does not run", () => {
    const onB = vi.fn();
    render(<Menu onB={onB} />);
    open();
    const item = screen.getByRole("menuitem", { name: "Segundo" });
    expect(item).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(item);
    expect(onB).not.toHaveBeenCalled();
  });

  it("Escape closes it", () => {
    render(<Menu />);
    open();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens with the keyboard", () => {
    render(<Menu />);
    fireEvent.keyDown(screen.getByRole("button", { name: "Abrir" }), { key: "Enter" });
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });
});

describe("DropdownMenuPoint", () => {
  it("opens a menu at a screen point, for a right-click", () => {
    const onSelect = vi.fn();
    render(
      <DropdownMenu open>
        <DropdownMenuPoint x={120} y={80} />
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={onSelect}>Editar</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitem", { name: "Editar" }));
    expect(onSelect).toHaveBeenCalledOnce();
    const anchor = document.querySelector("span.fixed") as HTMLElement;
    expect(anchor).toHaveStyle({ left: "120px", top: "80px" });
    expect(anchor).toHaveAttribute("aria-hidden", "true");
  });
});
