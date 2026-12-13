import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./empty-state";
import { Panel } from "./panel";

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

  it.each([
    ["void", "bg-void"],
    ["canvas", "bg-canvas"],
    ["surface", "bg-surface"],
  ] as const)("%s tone", (tone, expected) => {
    render(<Panel tone={tone}>t</Panel>);
    expect(screen.getByText("t")).toHaveClass(expected);
  });

  it("card adds the 1px edge border and 12px radius", () => {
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

  it("passes other attributes through", () => {
    render(
      <Panel tone="void" aria-label="área" className="extra">
        y
      </Panel>,
    );
    expect(screen.getByLabelText("área")).toHaveClass("extra", "bg-void");
  });
});

describe("EmptyState", () => {
  it("shows the message quietly", () => {
    render(<EmptyState>Nothing</EmptyState>);
    expect(screen.getByText("Nothing")).toHaveClass("text-fog");
  });
});
