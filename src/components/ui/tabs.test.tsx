import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  SegmentedTabsList,
  SegmentedTabsTrigger,
  SessionTabList,
  SessionTabTrigger,
  Tabs,
  TabsContent,
  UnderlineTabsList,
  UnderlineTabsTrigger,
} from "./tabs";

function Demo({
  List,
  Trigger,
  onChange,
}: {
  List: typeof UnderlineTabsList;
  Trigger: typeof UnderlineTabsTrigger;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = useState("a");
  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    >
      <List aria-label="Visões">
        <Trigger value="a">A</Trigger>
        <Trigger value="b">B</Trigger>
        <Trigger value="c" disabled>
          C
        </Trigger>
      </List>
      <TabsContent value="a">painel A</TabsContent>
      <TabsContent value="b">painel B</TabsContent>
    </Tabs>
  );
}

const KINDS = [
  ["segmented", SegmentedTabsList, SegmentedTabsTrigger],
  ["underline", UnderlineTabsList, UnderlineTabsTrigger],
  ["session", SessionTabList, SessionTabTrigger],
] as const;

describe.each(KINDS)("%s tabs", (_name, List, Trigger) => {
  it("exposes a tablist with the active tab selected", () => {
    render(<Demo List={List} Trigger={Trigger} />);
    expect(screen.getByRole("tablist", { name: "Visões" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "A" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "B" })).toHaveAttribute("aria-selected", "false");
  });

  it("switches on pointer press and shows the matching panel", () => {
    const onChange = vi.fn();
    render(<Demo List={List} Trigger={Trigger} onChange={onChange} />);
    expect(screen.getByText("painel A")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "B" }));
    expect(onChange).toHaveBeenCalledWith("b");
    expect(screen.getByRole("tab", { name: "B" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("painel B")).toBeInTheDocument();
    expect(screen.queryByText("painel A")).toBeNull();
  });

  it("moves with the arrow keys", async () => {
    render(<Demo List={List} Trigger={Trigger} />);
    const first = screen.getByRole("tab", { name: "A" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    await waitFor(() => expect(screen.getByRole("tab", { name: "B" })).toHaveFocus());
  });

  it("a disabled tab cannot be selected", () => {
    const onChange = vi.fn();
    render(<Demo List={List} Trigger={Trigger} onChange={onChange} />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "C" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("tab looks", () => {
  it("segmented sits on a bordered track and the active tab is lifted", () => {
    render(<Demo List={SegmentedTabsList} Trigger={SegmentedTabsTrigger} />);
    expect(screen.getByRole("tablist")).toHaveClass("bg-canvas", "border-edge");
    expect(screen.getByRole("tab", { name: "A" })).toHaveClass(
      "data-[state=active]:bg-edge",
      "data-[state=active]:border-edge-strong",
    );
  });

  it("underline marks the active tab with a red line", () => {
    render(<Demo List={UnderlineTabsList} Trigger={UnderlineTabsTrigger} />);
    expect(screen.getByRole("tab", { name: "A" })).toHaveClass(
      "data-[state=active]:border-primary",
    );
    expect(screen.getByRole("tablist")).toHaveClass("border-b", "border-edge");
  });

  it("session strip scrolls sideways, melts the open tab into the surface", () => {
    render(<Demo List={SessionTabList} Trigger={SessionTabTrigger} />);
    expect(screen.getByRole("tablist")).toHaveClass(
      "scrollbar-minimal",
      "overflow-x-auto",
      "bg-canvas",
    );
    expect(screen.getByRole("tab", { name: "A" })).toHaveClass(
      "data-[state=active]:bg-surface",
      "data-[state=inactive]:border-b",
    );
  });
});
