import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SAINT_GEORGE_ART } from "./georgeAscii";
import { NoWorkspace } from "./NoWorkspace";

describe("NoWorkspace", () => {
  it("explains what a workspace is and offers to create one", () => {
    render(<NoWorkspace />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("No workspace open");
    expect(screen.getByText(/the agents' rule/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New workspace" })).toBeInTheDocument();
  });

  it("shows the three local facts", () => {
    render(<NoWorkspace />);
    expect(screen.getByText("Worktrees and disk")).toBeInTheDocument();
    expect(screen.getByText("0 MB")).toBeInTheDocument();
    expect(screen.getByText("Sessions and agents")).toBeInTheDocument();
    expect(screen.getByText("0 active")).toBeInTheDocument();
    expect(screen.getByText("Git control")).toBeInTheDocument();
    expect(screen.getByText("100% manual")).toBeInTheDocument();
  });

  it("draws Saint George as an image with red accents and no leftover markers", () => {
    render(<NoWorkspace />);
    const art = screen.getByRole("img", { name: "ASCII art of Saint George" });
    expect(art.querySelectorAll("span.text-signal").length).toBeGreaterThan(0);
    expect(art.textContent).not.toMatch(/[⟦⟧]/);
    expect(art.textContent).toBe(SAINT_GEORGE_ART.replace(/[⟦⟧]/g, ""));
  });
});

describe("SaintGeorgeArt cropping", () => {
  it("never scrolls: it is clipped by its container instead", () => {
    render(<NoWorkspace />);
    const art = screen.getByRole("img", { name: "ASCII art of Saint George" });
    expect(art).not.toHaveClass("overflow-x-auto", "overflow-auto", "overflow-scroll");
    expect(art).toHaveClass("shrink-0");
    expect(art.parentElement).toHaveClass("overflow-hidden", "justify-center");
  });
});

describe("SAINT_GEORGE_ART", () => {
  it("has balanced red markers on every line", () => {
    for (const line of SAINT_GEORGE_ART.split("\n"))
      expect(line.split("⟦").length).toBe(line.split("⟧").length);
  });
});
