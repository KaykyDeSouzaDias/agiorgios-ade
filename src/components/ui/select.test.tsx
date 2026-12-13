import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Select } from "./select";

const OPTIONS = [
  { value: "main", label: "main" },
  { value: "develop", label: "develop" },
];

function Demo({
  onValueChange,
  ...props
}: Partial<React.ComponentProps<typeof Select>> & { onValueChange?: (v: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <Select
      label="Base"
      value={value}
      placeholder="Escolha"
      options={OPTIONS}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
      {...props}
    />
  );
}

const open = () => fireEvent.keyDown(screen.getByLabelText("Base"), { key: "Enter" });

describe("Select", () => {
  it("is a labelled trigger that shows the placeholder when nothing is chosen", () => {
    render(<Demo />);
    const trigger = screen.getByLabelText("Base");
    expect(trigger).toHaveAttribute("role", "combobox");
    expect(trigger).toHaveTextContent("Escolha");
    expect(trigger).toHaveClass("bg-canvas", "border-edge-strong", "rounded-input");
  });

  it("has the input states: hover, and red border and ring when focused or open", () => {
    render(<Demo />);
    const trigger = screen.getByLabelText("Base");
    expect(trigger).toHaveClass("hover:border-ash", "focus:border-primary");
    expect(trigger.className).toContain("rgba(193,18,31,0.30)");
    expect(trigger).toHaveClass("data-[state=open]:border-primary");
    expect(trigger).toHaveAttribute("data-field");
  });

  it("opens with the keyboard and lists the options", () => {
    render(<Demo />);
    open();
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["main", "develop"]);
  });

  it("choosing an option reports it, shows it and closes the panel", () => {
    const onValueChange = vi.fn();
    render(<Demo onValueChange={onValueChange} />);
    open();
    fireEvent.click(screen.getByRole("option", { name: "develop" }));
    expect(onValueChange).toHaveBeenCalledWith("develop");
    expect(screen.getByLabelText("Base")).toHaveTextContent("develop");
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("marks the chosen option", () => {
    render(<Demo />);
    open();
    fireEvent.click(screen.getByRole("option", { name: "main" }));
    open();
    expect(screen.getByRole("option", { name: "main" })).toHaveAttribute("data-state", "checked");
  });

  it("Escape closes without choosing", () => {
    const onValueChange = vi.fn();
    render(<Demo onValueChange={onValueChange} />);
    open();
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    expect(screen.queryByRole("option")).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("disabled does not open", () => {
    render(<Demo disabled />);
    expect(screen.getByLabelText("Base")).toBeDisabled();
    open();
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("an error marks it invalid and describes it", () => {
    render(<Demo error="Escolha uma base" />);
    const trigger = screen.getByLabelText("Base");
    expect(trigger).toHaveAttribute("aria-invalid", "true");
    expect(trigger).toHaveAccessibleDescription("Escolha uma base");
    expect(trigger).toHaveClass("border-danger");
  });

  it("mono is for branches and paths", () => {
    render(<Demo mono />);
    expect(screen.getByLabelText("Base")).toHaveClass("text-mono");
  });
});
