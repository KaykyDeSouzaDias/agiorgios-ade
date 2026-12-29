import { describe, expect, it } from "vitest";
import type { Session } from "@/lib/store";
import { branchProblem } from "./newSessionRules";

const session = (repo: string, branch: string): Session => ({
  id: "s1",
  workspaceId: "w1",
  name: "n",
  repo,
  branch,
  baseBranch: "main",
  subdir: "",
  status: "saved",
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
});

const draft = {
  repo: "C:\\code\\api",
  branch: "feat/x",
  mode: "new" as const,
  branches: [],
  creating: [],
};

describe("branchProblem", () => {
  it("accepts a free branch name and an empty one", () => {
    expect(branchProblem({ ...draft, sessions: [] })).toBeNull();
    expect(branchProblem({ ...draft, branch: "", sessions: [] })).toBeNull();
  });

  it("refuses a branch that already has a session, whatever the path spelling", () => {
    const sessions = [session("c:/code/api/", "feat/x")];
    expect(branchProblem({ ...draft, sessions })).toBe("sessions.new.taken");
    expect(branchProblem({ ...draft, mode: "existing", sessions })).toBe("sessions.new.taken");
  });

  it("refuses a branch whose session is still in the queue", () => {
    const creating = [{ repo: "c:/code/api/", branch: "feat/x" }];
    expect(branchProblem({ ...draft, creating, sessions: [] })).toBe("sessions.new.queued");
  });

  it("lets the same branch name live in another repo", () => {
    expect(branchProblem({ ...draft, sessions: [session("C:\\code\\web", "feat/x")] })).toBeNull();
  });

  it("refuses a new branch that already exists, but not when opening an existing one", () => {
    const branches = ["main", "feat/x"];
    expect(branchProblem({ ...draft, branches, sessions: [] })).toBe("sessions.new.exists");
    expect(branchProblem({ ...draft, branches, mode: "existing", sessions: [] })).toBeNull();
  });
});
