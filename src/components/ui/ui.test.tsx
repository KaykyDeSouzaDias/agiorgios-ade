import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./button";
import { Divider } from "./divider";
import { EmptyState } from "./empty-state";
import { Panel } from "./panel";
import { PillTag } from "./pill-tag";

describe("Button", () => {
  it("is a primary, non-submit button by default and fires onClick", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    const button = screen.getByRole("button", { name: "Go" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("bg-ink", "rounded-button");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("ghost has no fill and a disabled button does not fire", () => {
    const onClick = vi.fn();
    render(
      <Button variant="ghost" disabled onClick={onClick}>
        Quiet
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Quiet" });
    expect(button).toHaveClass("bg-transparent");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("is reachable with the keyboard", () => {
    render(<Button>Tab</Button>);
    screen.getByRole("button").focus();
    expect(screen.getByRole("button")).toHaveFocus();
  });
});

describe("PillTag", () => {
  it("renders a pill with bold micro-label styling", () => {
    render(<PillTag>alpha</PillTag>);
    expect(screen.getByText("alpha")).toHaveClass("rounded-pill", "font-bold");
  });
});

describe("Panel", () => {
  it("applies the tone, padding and the requested element", () => {
    render(
      <Panel tone="crimson" as="header">
        hi
      </Panel>,
    );
    const el = screen.getByText("hi");
    expect(el.tagName).toBe("HEADER");
    expect(el).toHaveClass("bg-crimson", "text-on-crimson", "p-panel");
  });

  it("flush drops the padding", () => {
    render(
      <Panel tone="terminal" flush>
        x
      </Panel>,
    );
    expect(screen.getByText("x")).not.toHaveClass("p-panel");
  });
});

describe("Divider", () => {
  it("is decorative: hidden from assistive tech", () => {
    const { container } = render(<Divider />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("pattern")).not.toBeNull();
  });
});

describe("EmptyState", () => {
  it("shows the message under a meander", () => {
    const { container } = render(<EmptyState>Nothing</EmptyState>);
    expect(screen.getByText("Nothing")).toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeNull();
  });
});
