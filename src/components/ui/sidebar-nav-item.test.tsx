import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SidebarNavItem } from "./sidebar-nav-item";

describe("SidebarNavItem", () => {
  it("shows icon, label and badge when the rail is open", () => {
    render(<SidebarNavItem label="Início" icon={<i data-testid="icon" />} badge={<b>3</b>} />);
    const button = screen.getByRole("button", { name: "Início3" });
    expect(button).toHaveTextContent("Início");
    expect(button).toHaveTextContent("3");
    expect(screen.getByTestId("icon")).toBeInTheDocument();
    expect(button).toHaveClass("w-full", "justify-start");
  });

  it("truncates a long label", () => {
    render(<SidebarNavItem label="Um nome muito longo" icon={<i />} />);
    expect(screen.getByText("Um nome muito longo")).toHaveClass("truncate");
  });

  it("folded, it is a centred icon named by aria-label, with no text or badge", () => {
    render(<SidebarNavItem label="Início" icon={<i />} collapsed badge={<b>3</b>} />);
    const button = screen.getByRole("button", { name: "Início" });
    expect(button).toHaveClass("justify-center", "px-0");
    expect(button).not.toHaveTextContent("Início");
    expect(button).not.toHaveTextContent("3");
  });

  it("folded, it shows the name in a tooltip on focus", async () => {
    render(<SidebarNavItem label="Início" icon={<i />} collapsed />);
    fireEvent.focus(screen.getByRole("button", { name: "Início" }));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Início");
  });

  it("open, it has no tooltip", () => {
    render(<SidebarNavItem label="Início" icon={<i />} />);
    fireEvent.focus(screen.getByRole("button"));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("marks the current page and fires onClick", () => {
    const onClick = vi.fn();
    render(<SidebarNavItem label="Início" icon={<i />} aria-current="page" onClick={onClick} />);
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("aria-current", "page");
    expect(button).toHaveClass("aria-[current=page]:bg-edge");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("passes a context-menu handler through", () => {
    const onContextMenu = vi.fn();
    render(<SidebarNavItem label="W" icon={<i />} onContextMenu={onContextMenu} />);
    fireEvent.contextMenu(screen.getByRole("button"));
    expect(onContextMenu).toHaveBeenCalledOnce();
  });
});
