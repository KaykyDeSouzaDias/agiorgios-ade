import { beforeEach, describe, expect, it } from "vitest";
import { useSessionsStore } from "./sessions.store";

const input = { name: "rate limit", repo: "api", branch: "feature/rate-limit" };

describe("sessions store", () => {
  beforeEach(() => useSessionsStore.setState({ sessions: [] }));

  it("adds a session as active", () => {
    const session = useSessionsStore.getState().addSession(input);
    expect(session.status).toBe("active");
    expect(useSessionsStore.getState().sessions).toHaveLength(1);
  });

  it("does not create a second session for the same repo and branch", () => {
    const first = useSessionsStore.getState().addSession(input);
    const second = useSessionsStore.getState().addSession({ ...input, name: "other" });
    expect(second.id).toBe(first.id);
    expect(useSessionsStore.getState().sessions).toHaveLength(1);
  });

  it("keeps the session when it is saved, and brings it back on resume", () => {
    const { id } = useSessionsStore.getState().addSession(input);
    useSessionsStore.getState().saveSession(id);
    expect(useSessionsStore.getState().sessions[0]?.status).toBe("saved");
    useSessionsStore.getState().resumeSession(id);
    expect(useSessionsStore.getState().sessions[0]?.status).toBe("active");
  });

  it("forgets a session only when it is deleted", () => {
    const { id } = useSessionsStore.getState().addSession(input);
    useSessionsStore.getState().deleteSession(id);
    expect(useSessionsStore.getState().sessions).toHaveLength(0);
  });
});
