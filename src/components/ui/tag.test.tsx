import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Tag } from "./tag";

describe("Tag", () => {
  it("is neutral by default", () => {
    render(<Tag>alpha</Tag>);
    expect(screen.getByText("alpha")).toHaveClass("rounded-button", "border-edge", "text-fog");
  });

  it.each([
    ["success", "text-ok"],
    ["warning", "text-warn"],
    ["danger", "text-danger-soft"],
    ["mono", "font-mono"],
  ] as const)("%s tone", (tone, expected) => {
    render(<Tag tone={tone}>t</Tag>);
    expect(screen.getByText("t")).toHaveClass(expected);
  });

  it("dot adds a 6px dot in the tone's colour", () => {
    render(
      <Tag tone="warning" dot>
        run
      </Tag>,
    );
    const dot = screen.getByText("run").firstElementChild;
    expect(dot).toHaveClass("bg-warn", "size-1");
    expect(dot).toHaveAttribute("aria-hidden", "true");
  });

  it("has no remove button unless onRemove is given", () => {
    render(<Tag>plain</Tag>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("onRemove adds a remove button that fires", () => {
    const onRemove = vi.fn();
    render(<Tag onRemove={onRemove}>gamma</Tag>);
    fireEvent.click(screen.getByRole("button", { name: "Remover" }));
    expect(onRemove).toHaveBeenCalledOnce();
  });
});
