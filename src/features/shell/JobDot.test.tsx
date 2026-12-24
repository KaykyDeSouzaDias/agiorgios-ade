import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useJobsStore } from "@/features/terminals/jobStatus.store";
import { ConversationDot, OwnerDot, WorkspaceDot } from "./JobDot";

const report = (pane: string, kind: "working" | "done" | "attention") =>
  act(() => useJobsStore.getState().agentEvent({ pane, kind }));

describe("job dots", () => {
  beforeEach(() => useJobsStore.setState({ byPane: {} }));

  it("shows the session dot until there is a job to tell about, and says it in words", () => {
    const { container } = render(<OwnerDot id="s" status="saved" />);
    expect(container.firstChild).toHaveAttribute("data-job", "idle");
    report("s:claude", "working");
    expect(container.firstChild).toHaveAttribute("data-job", "working");
    expect(screen.getByText("Working")).toBeInTheDocument();
  });

  it("swaps the conversation icon for the dot", () => {
    const { container } = render(<ConversationDot id="c" />);
    expect(container.querySelector("svg")).toBeInTheDocument();
    report("c:claude", "done");
    expect(container.querySelector("svg")).not.toBeInTheDocument();
    expect(screen.getByText("Finished")).toBeInTheDocument();
  });

  it("marks a workspace only when one of its sessions has something to tell", () => {
    const { container } = render(<WorkspaceDot sessionIds={["s"]} />);
    report("other:claude", "attention");
    expect(container).toBeEmptyDOMElement();
    report("s:claude", "attention");
    expect(screen.getByText("Needs you")).toBeInTheDocument();
  });
});
