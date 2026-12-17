# Review changes

![Review changes](../assets/features/review.gif)

A live, read-only diff of what the agent changed, next to the terminals. Open the folder in VS Code when you want to edit.

The **Changes** tab of a session shows the uncommitted changes of its worktree, live and read-only.

- Changed files with `A`, `M`, `D`, `R` letters and `+`/`-` counts, and the hunks of the selected file.
- "Open in VS Code" takes the session id, not a path, so it can only open folders the app created.
- Read-only on purpose: committing, staging and pushing happen in the git shell ([manual git](../product-overview.md)).

![The Changes tab](../assets/screenshots/diff.png)

<sub>Screenshots and GIFs use sample data. [Back to the README](../../README.md#features)</sub>
