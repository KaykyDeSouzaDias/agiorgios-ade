# Spike harness

Throwaway code used to measure terminals. It is **not** part of the app and must not be merged.

- `terminals-harness.patch`: turns the app into a grid of N terminals (`AGIORGIOS_SPIKE_TERMINALS`) that can
  each run a command (`AGIORGIOS_SPIKE_LOAD`). Apply it to the commit it was made against (`421e71f`):
  `git apply docs/spikes/harness/terminals-harness.patch`, then `pnpm tauri build --no-bundle`.
- `measure-terminals.ps1`: starts the release build, waits, and prints memory and CPU of the whole process
  tree. `pwsh docs/spikes/harness/measure-terminals.ps1 -Terminals 10 -Load '<shell command>' -Seconds 30`.

Results and conclusions: [../2026-12-technical-risks.md](../2026-12-technical-risks.md).
