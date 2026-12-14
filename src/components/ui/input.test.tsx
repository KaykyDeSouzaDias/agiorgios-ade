import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Field } from "./field";
import { Input, Textarea } from "./input";

describe("Input", () => {
  it("is a 32px input on the canvas with a Steel Border and typing works", () => {
    const onChange = vi.fn();
    render(<Input aria-label="n" onChange={onChange} />);
    const input = screen.getByLabelText("n");
    expect(input).toHaveClass("h-4", "bg-canvas", "border-edge-strong", "rounded-input");
    fireEvent.change(input, { target: { value: "x" } });
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("has a hover and a red focus state, and only transitions border and shadow", () => {
    render(<Input aria-label="n" />);
    const input = screen.getByLabelText("n");
    expect(input).toHaveClass("hover:border-ash", "focus:border-primary");
    expect(input.className).toContain("transition-[border-color,box-shadow]");
    expect(input.className).not.toContain("transition-all");
  });

  it("mono is for paths and branches", () => {
    render(<Input aria-label="p" mono />);
    expect(screen.getByLabelText("p")).toHaveClass("text-mono");
  });

  it("invalid shows a red border and aria-invalid", () => {
    render(<Input aria-label="n" invalid />);
    const input = screen.getByLabelText("n");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveClass("border-danger");
  });

  it("disabled cannot be typed in", () => {
    render(<Input aria-label="n" disabled />);
    expect(screen.getByLabelText("n")).toBeDisabled();
  });

  it("leftIcon and rightAction sit beside the input and make room for it", () => {
    const onClear = vi.fn();
    render(
      <Input
        aria-label="n"
        leftIcon={<i data-testid="icon" />}
        rightAction={<button onClick={onClear}>cleanr</button>}
      />,
    );
    expect(screen.getByTestId("icon")).toBeInTheDocument();
    expect(screen.getByLabelText("n")).toHaveClass("pl-4", "pr-4");
    fireEvent.click(screen.getByRole("button", { name: "cleanr" }));
    expect(onClear).toHaveBeenCalledOnce();
  });
});

describe("Textarea", () => {
  it("is a multi-line field with the same states", () => {
    render(<Textarea aria-label="t" invalid mono />);
    const area = screen.getByLabelText("t");
    expect(area.tagName).toBe("TEXTAREA");
    expect(area).toHaveClass("border-danger", "text-mono");
    expect(area).toHaveAttribute("aria-invalid", "true");
  });
});

describe("Field", () => {
  it("links the label to the input", () => {
    render(<Field label="Nome" defaultValue="x" />);
    const input = screen.getByLabelText("Nome");
    expect(input).toHaveValue("x");
    expect(screen.getByText("Nome")).toHaveAttribute("for", input.id);
  });

  it("uses monospace and flags invalid input", () => {
    render(<Field label="Folder" mono invalid />);
    const input = screen.getByLabelText("Folder");
    expect(input).toHaveClass("text-mono", "border-danger");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("an error message marks it invalid and describes the input", () => {
    render(<Field label="Nome" error="Obrigatório" />);
    const input = screen.getByLabelText("Nome");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Obrigatório");
    expect(screen.getByText("Obrigatório")).toHaveClass("text-danger-soft");
  });

  it("passes the usual input props through", () => {
    render(<Field label="Nome" placeholder="digite" readOnly />);
    const input = screen.getByLabelText("Nome");
    expect(input).toHaveAttribute("placeholder", "digite");
    expect(input).toHaveAttribute("readonly");
  });
});

describe("focus design", () => {
  it("focus is a primary border with a 3px ring at 30%, and rest has an invisible ring", () => {
    render(<Input aria-label="n" />);
    const input = screen.getByLabelText("n");
    expect(input).toHaveClass("focus:border-primary");
    expect(input.className).toContain("focus:shadow-[0_0_0_3px_rgba(193,18,31,0.30)]");
    expect(input.className).toContain("shadow-[0_0_0_0_rgba(193,18,31,0)]");
  });

  it("opts out of the global white outline so only the primary ring shows", () => {
    render(<Input aria-label="n" />);
    expect(screen.getByLabelText("n")).toHaveAttribute("data-field");
    const css = readFileSync(resolve(__dirname, "../../index.css"), "utf8");
    expect(css).toMatch(/\[data-field\]:focus-visible\s*{\s*outline:\s*none/);
  });

  it("textarea grows vertically only, from 68px", () => {
    render(<Textarea aria-label="t" />);
    const area = screen.getByLabelText("t");
    expect(area).toHaveClass("resize-y", "min-h-[68px]", "focus:border-primary");
    expect(area).toHaveAttribute("data-field");
  });
});
