import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./button";
import { EmptyState } from "./empty-state";
import { Panel } from "./panel";
import { PillTag } from "./pill-tag";

describe("Button", () => {
  it("is a primary, non-submit button by default and fires onClick", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    const button = screen.getByRole("button", { name: "Go" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("bg-paper", "text-on-paper", "rounded-button");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it.each([
    ["secondary", "border-edge"],
    ["brand", "bg-primary"],
    ["ghost", "bg-transparent"],
    ["icon", "rounded-pill"],
    ["nav", "w-full"],
    ["chrome", "rounded-sm"],
  ] as const)("%s variant has its own styling", (variant, expected) => {
    render(<Button variant={variant}>V</Button>);
    expect(screen.getByRole("button")).toHaveClass(expected);
  });

  it("a disabled primary button is muted, not Paper White", () => {
    render(<Button disabled>Off</Button>);
    expect(screen.getByRole("button")).toHaveClass("disabled:bg-canvas", "disabled:text-fog");
  });

  it("a disabled button does not fire", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Quiet
      </Button>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Quiet" }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("is reachable with the keyboard", () => {
    render(<Button>Tab</Button>);
    screen.getByRole("button").focus();
    expect(screen.getByRole("button")).toHaveFocus();
  });
});

describe("PillTag", () => {
  it("renders a neutral pill by default", () => {
    render(<PillTag>alpha</PillTag>);
    expect(screen.getByText("alpha")).toHaveClass("rounded-pill", "border-edge-strong");
  });

  it("brand tone uses the red signal", () => {
    render(<PillTag tone="brand">beta</PillTag>);
    expect(screen.getByText("beta")).toHaveClass("border-signal", "text-signal");
  });
});

describe("Panel", () => {
  it("applies the surface tone, padding and the requested element", () => {
    render(
      <Panel tone="surface" as="header">
        hi
      </Panel>,
    );
    const el = screen.getByText("hi");
    expect(el.tagName).toBe("HEADER");
    expect(el).toHaveClass("bg-surface", "text-ink", "p-2");
    expect(el).not.toHaveClass("rounded-card");
  });

  it("card adds the 1px edge border and 10px radius", () => {
    render(
      <Panel tone="void" card>
        c
      </Panel>,
    );
    expect(screen.getByText("c")).toHaveClass("rounded-card", "border", "border-edge");
  });

  it("flush drops the padding", () => {
    render(
      <Panel tone="void" flush>
        x
      </Panel>,
    );
    expect(screen.getByText("x")).not.toHaveClass("p-2");
  });
});

describe("EmptyState", () => {
  it("shows the message", () => {
    render(<EmptyState>Nothing</EmptyState>);
    expect(screen.getByText("Nothing")).toBeInTheDocument();
  });
});
