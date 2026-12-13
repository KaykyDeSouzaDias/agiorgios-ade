import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Field } from "./field";
import { Modal } from "./modal";

describe("Modal", () => {
  it("is a labelled dialog with description, body and footer", () => {
    render(
      <Modal title="Título" description="Explicação" onClose={vi.fn()} footer={<button>OK</button>}>
        corpo
      </Modal>,
    );
    const dialog = screen.getByRole("dialog", { name: "Título" });
    expect(dialog).toHaveAccessibleDescription("Explicação");
    expect(dialog).toHaveTextContent("corpo");
    expect(screen.getByRole("button", { name: "OK" })).toBeInTheDocument();
  });

  it("closes from the X button, Escape and the backdrop", () => {
    const onClose = vi.fn();
    render(<Modal title="T" onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Fechar janela" }));
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.mouseDown(screen.getByRole("dialog").parentElement as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("does not close when the click starts inside the dialog", () => {
    const onClose = vi.fn();
    render(<Modal title="T" onClose={onClose} />);
    fireEvent.mouseDown(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("alert variant is an alertdialog, red, and ignores the backdrop and has no X", () => {
    const onClose = vi.fn();
    render(<Modal title="Excluir?" variant="alert" onClose={onClose} />);
    const dialog = screen.getByRole("alertdialog", { name: "Excluir?" });
    expect(dialog).toHaveClass("border-primary");
    fireEvent.mouseDown(dialog.parentElement as HTMLElement);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Fechar janela" })).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("takes focus on open and gives it back on close", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const { unmount } = render(<Modal title="T" onClose={vi.fn()} />);
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    unmount();
    await waitFor(() => expect(opener).toHaveFocus());
    opener.remove();
  });
});

describe("Field", () => {
  it("links the label to the input", () => {
    render(<Field label="Nome" defaultValue="x" />);
    expect(screen.getByLabelText("Nome")).toHaveValue("x");
  });

  it("uses monospace for copyable values and flags invalid input", () => {
    render(<Field label="Pasta" mono invalid />);
    const input = screen.getByLabelText("Pasta");
    expect(input).toHaveClass("text-mono", "border-danger");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });
});
