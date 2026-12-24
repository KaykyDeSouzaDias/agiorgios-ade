import { describe, expect, it } from "vitest";
import type { AgentEvent } from "@/lib/jobs";
import {
  agentStep,
  answered,
  combine,
  commandEnded,
  commandRanLong,
  commandStarted,
  idleJob,
  isEndless,
  ownerOfPane,
  seen,
  type PaneJob,
} from "./jobStatus";

const event = (kind: AgentEvent["kind"], more: Partial<AgentEvent> = {}): AgentEvent => ({
  pane: "s:claude",
  kind,
  ...more,
});

const run = (...events: AgentEvent[]): PaneJob => events.reduce(agentStep, idleJob);

describe("Claude Code jobs", () => {
  it("is done only when nothing that ends is still running", () => {
    const subagent = { kind: "subagent" };
    const waiting = run(event("working"), event("done", { background: [subagent] }));
    expect(waiting.state).toBe("working");
    // Claude wakes up by itself and ends the turn with nothing left.
    const after = [event("working"), event("done", { background: [] })].reduce(agentStep, waiting);
    expect(after.state).toBe("done");
  });

  it("waits for a background command that ends, not for a server", () => {
    const shell = (command: string) => ({ kind: "shell", command });
    expect(run(event("done", { background: [shell("pnpm test")] })).state).toBe("working");
    const served = run(event("done", { background: [shell("pnpm dev")] }));
    expect(served).toMatchObject({ state: "done", background: 1 });
  });

  it("asks for attention until the one asking goes on", () => {
    const asking = run(event("working"), event("attention", { actor: "a1" }));
    expect(agentStep(asking, event("working", { actor: "a2" })).state).toBe("attention");
    expect(agentStep(asking, event("working")).state).toBe("attention");
    expect(agentStep(asking, event("done", { background: [{ kind: "subagent" }] })).state).toBe(
      "attention",
    );
    expect(agentStep(asking, event("working", { actor: "a1" })).state).toBe("working");
    expect(run(event("attention"), event("working", { actor: "a2" })).state).toBe("working");
  });

  it("goes back to working when the user answers, not on any other key", () => {
    const asking = run(event("attention"));
    expect(answered(asking, "\r").state).toBe("working");
    expect(answered(asking, "2").state).toBe("working");
    expect(answered(asking, "\x1b[A").state).toBe("attention");
    expect(answered(run(event("done")), "\r").state).toBe("done");
  });

  it("handles a failure, an interrupt and the end of the conversation", () => {
    expect(run(event("working"), event("failed")).state).toBe("failed");
    expect(run(event("working"), event("interrupted")).state).toBe("idle");
    expect(run(event("working"), event("end"))).toMatchObject({ state: "idle", agent: false });
    expect(run(event("done"), event("session")).state).toBe("idle");
  });

  it("forgets a result once seen, never a question", () => {
    expect(seen(run(event("done"))).state).toBe("idle");
    expect(seen(run(event("attention"))).state).toBe("attention");
  });
});

describe("shell commands", () => {
  const long = (line: string) => commandRanLong(commandStarted(idleJob, line));

  it("tells about a long command and not about a short one", () => {
    expect(long("./build.ps1").state).toBe("working");
    expect(commandEnded(long("./build.ps1"), 0).state).toBe("done");
    expect(commandEnded(long("./build.ps1"), 1).state).toBe("failed");
    expect(commandEnded(commandStarted(idleJob, "ls"), 0).state).toBe("idle");
  });

  it("does not show a server as working, but says when it breaks", () => {
    expect(long("pnpm dev").state).toBe("idle");
    expect(commandEnded(long("pnpm dev"), 0).state).toBe("idle");
    expect(commandEnded(long("pnpm dev"), 1).state).toBe("failed");
  });

  it("leaves the state to the hooks while Claude is the command", () => {
    const claude = commandRanLong(agentStep(commandStarted(idleJob, "claude"), event("session")));
    expect(claude.state).toBe("idle");
    expect(commandEnded(claude, 0)).toMatchObject({ state: "idle", agent: false });
    expect(commandStarted(run(event("working")), "yes").state).toBe("working");
  });

  it("ignores a prompt with no command before it", () => {
    expect(commandEnded(idleJob, 0)).toBe(idleJob);
    expect(commandRanLong(idleJob)).toBe(idleJob);
  });
});

describe("isEndless", () => {
  it.each([
    "pnpm dev",
    "npm run start",
    "pnpm tauri dev",
    "yarn test:watch",
    "jest --watchAll",
    "vite",
    "npx vite --port 3000",
    "python -m http.server",
    "python manage.py runserver",
    "docker compose up",
    "tail -f app.log",
    "Get-Content app.log -Wait",
  ])("%s runs until stopped", (command) => expect(isEndless(command)).toBe(true));

  it.each([
    "pnpm test",
    "cargo build",
    "vite build",
    "docker compose up -d",
    "Start-Sleep 30",
    'git commit -m "start the dev server"',
    "./deploy-dev.sh",
  ])("%s is expected to end", (command) => expect(isEndless(command)).toBe(false));
});

describe("combine", () => {
  it("shows the most urgent, and never done while something works", () => {
    expect(combine(["done", "working"])).toBe("working");
    expect(combine(["working", "attention"])).toBe("attention");
    expect(combine(["idle", "done"])).toBe("done");
    expect(combine([])).toBe("idle");
    expect(ownerOfPane("s1:extra:2")).toBe("s1");
  });
});
