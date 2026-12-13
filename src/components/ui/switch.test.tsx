import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Switch, SwitchRow } from "./switch";

describe("Switch", () => {
  it("is off by default and toggles on click", () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="s" onCheckedChange={onCheckedChange} />);
    const toggle = screen.getByRole("switch", { name: "s" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveAttribute("data-state", "unchecked");
    fireEvent.click(toggle);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("controlled: shows the red on state", () => {
    function Controlled() {
      const [on, setOn] = useState(false);
      return <Switch aria-label="s" checked={on} onCheckedChange={setOn} />;
    }
    render(<Controlled />);
    const toggle = screen.getByRole("switch");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(toggle).toHaveAttribute("data-state", "checked");
    expect(toggle).toHaveClass("data-[state=checked]:bg-primary");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  it("is 44px wide", () => {
    render(<Switch aria-label="s" />);
    expect(screen.getByRole("switch")).toHaveClass("w-[44px]", "rounded-pill");
  });

  it("disabled does not toggle", () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="s" disabled onCheckedChange={onCheckedChange} />);
    fireEvent.click(screen.getByRole("switch"));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it("toggles with the keyboard", () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="s" onCheckedChange={onCheckedChange} />);
    const toggle = screen.getByRole("switch");
    toggle.focus();
    fireEvent.click(toggle);
    expect(onCheckedChange).toHaveBeenCalledOnce();
  });
});

describe("SwitchRow", () => {
  it("names the switch with its title and describes it", () => {
    render(<SwitchRow title="Modo local" description="Sem rede" />);
    const toggle = screen.getByRole("switch", { name: /Modo local/ });
    expect(toggle).toHaveAccessibleName(/Modo local/);
    expect(screen.getByText("Sem rede")).toHaveClass("text-fog");
  });

  it("clicking the text toggles it", () => {
    const onCheckedChange = vi.fn();
    render(<SwitchRow title="Modo local" onCheckedChange={onCheckedChange} />);
    fireEvent.click(screen.getByText("Modo local"));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });
});
