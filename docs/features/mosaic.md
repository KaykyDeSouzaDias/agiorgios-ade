# All terminals (mosaic)

![All terminals (mosaic)](../assets/features/mosaic.gif)

One tab shows every running terminal of every active session, so you can watch several agents at once.

The **All** tab (the first tab of the strip and the first link under the open workspace) shows one dockable panel per running terminal of every active session and of every open [conversation](conversations.md).

- Two columns at first, then move and resize as in a session; the arrangement is remembered.
- Each panel says its session and kind. The `⎇ branch` line under it opens that session.
- The header counts `N / 10 recommended panes` and turns amber past 10: the memory spike measured about 55 MB per terminal ([architecture](../architecture.md)).
- Sessions whose terminals were not started in this run are counted in a note, not started.

![The All tab](../assets/screenshots/mosaic.png)

<sub>Screenshots and GIFs use sample data. [Back to the README](../../README.md#features)</sub>
