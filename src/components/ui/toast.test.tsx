import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toast } from "./toast";

describe("Toast", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is a polite status for good news and an alert for bad news", () => {
    const { rerender } = render(<Toast onDismiss={vi.fn()}>Saved</Toast>);
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
    rerender(
      <Toast tone="danger" onDismiss={vi.fn()}>
        Failed
      </Toast>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Failed");
  });

  it("dismisses itself after the duration, even if the parent re-renders", () => {
    const onDismiss = vi.fn();
    const { rerender } = render(<Toast onDismiss={() => void onDismiss()}>x</Toast>);
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    rerender(<Toast onDismiss={() => void onDismiss()}>x</Toast>);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("closes from its X and stays when the duration is 0", () => {
    const onDismiss = vi.fn();
    render(
      <Toast duration={0} onDismiss={onDismiss}>
        x
      </Toast>,
    );
    act(() => {
      vi.advanceTimersByTime(60000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
