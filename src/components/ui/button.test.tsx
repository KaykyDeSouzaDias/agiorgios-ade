import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("is a primary (red), non-submit button by default and fires onClick", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    const button = screen.getByRole("button", { name: "Go" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("bg-primary", "text-on-primary", "rounded-button");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("can be a submit button", () => {
    render(<Button type="submit">Send</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "submit");
  });

  it.each([
    ["primary", "bg-primary"],
    ["secondary", "border-edge-strong"],
    ["brand", "bg-primary"],
    ["ghost", "bg-transparent"],
    ["danger-ghost", "text-danger-soft"],
    ["icon", "rounded-pill"],
    ["nav", "w-full"],
    ["chrome", "rounded-button"],
  ] as const)("%s variant has its own styling", (variant, expected) => {
    render(<Button variant={variant}>V</Button>);
    expect(screen.getByRole("button")).toHaveClass(expected);
  });

  it("has hover and pressed states", () => {
    render(<Button>Press</Button>);
    expect(screen.getByRole("button")).toHaveClass(
      "hover:bg-primary-hover",
      "active:bg-primary-hold",
    );
  });

  it("a disabled primary button is muted, not red, and does not fire", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Off
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Off" });
    expect(button).toHaveClass("disabled:bg-edge", "disabled:text-fog");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("loading disables the button, marks it busy and shows a spinner", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.querySelector("svg")).toHaveClass("animate-spin");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders left and right icons around the label", () => {
    render(
      <Button leftIcon={<i data-testid="left" />} rightIcon={<i data-testid="right" />}>
        Mid
      </Button>,
    );
    const button = screen.getByRole("button");
    expect(button.firstElementChild).toBe(screen.getByTestId("left"));
    expect(button.lastElementChild).toBe(screen.getByTestId("right"));
  });

  it("asChild gives the child element the button's look", () => {
    render(
      <Button asChild variant="secondary">
        <a href="/x">Link</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Link" });
    expect(link).toHaveClass("border-edge-strong", "rounded-button");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("merges a custom className over the variant", () => {
    render(<Button className="w-full">Wide</Button>);
    expect(screen.getByRole("button")).toHaveClass("w-full", "bg-primary");
  });

  it("is reachable with the keyboard", () => {
    render(<Button>Tab</Button>);
    screen.getByRole("button").focus();
    expect(screen.getByRole("button")).toHaveFocus();
  });
});
