import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card, CardContent, CardFooter, CardHeader } from "./card";

describe("Card", () => {
  it("is recessed by default: canvas fill, 1px edge, 12px radius", () => {
    render(<Card>one</Card>);
    expect(screen.getByText("one")).toHaveClass("bg-canvas", "border-edge", "rounded-card");
  });

  it.each([
    ["surface", "bg-surface"],
    ["interactive", "hover:border-edge-bright"],
    ["highlight", "border-primary/40"],
  ] as const)("%s variant", (variant, expected) => {
    render(<Card variant={variant}>v</Card>);
    expect(screen.getByText("v")).toHaveClass(expected);
  });

  it("renders the requested element", () => {
    render(<Card as="section">s</Card>);
    expect(screen.getByText("s").tagName).toBe("SECTION");
  });

  it("header shows title, description and actions", () => {
    render(<CardHeader title="Título" description="Descrição" actions={<button>Ação</button>} />);
    expect(screen.getByText("Título")).toBeInTheDocument();
    expect(screen.getByText("Descrição")).toHaveClass("text-fog");
    expect(screen.getByRole("button", { name: "Ação" })).toBeInTheDocument();
  });

  it("header omits the description when there is none", () => {
    render(<CardHeader title="Só título" />);
    expect(screen.getAllByText(/./)).toHaveLength(1);
  });

  it("content pads 16px (md) or 24px (lg)", () => {
    render(
      <>
        <CardContent>md</CardContent>
        <CardContent size="lg">lg</CardContent>
      </>,
    );
    expect(screen.getByText("md")).toHaveClass("p-2");
    expect(screen.getByText("lg")).toHaveClass("p-3");
  });

  it("footer is separated by a top border", () => {
    render(<CardFooter>f</CardFooter>);
    expect(screen.getByText("f")).toHaveClass("border-t", "border-edge");
  });
});
