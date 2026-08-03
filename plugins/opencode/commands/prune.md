---
description: Remove finished opencode jobs past the retention window.
argument-hint: ""
disable-model-invocation: true
allowed-tools: Bash(node *)
---

Run this command from the current workspace and return stdout verbatim:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/opencode-companion.mjs" prune
```

Removes the metadata and saved output of finished jobs older than the retention
window, for this workspace only. Running jobs are never touched, whatever their
age. The window defaults to 7 days; set `OPENCODE_COMPANION_RETENTION_DAYS` to
change it, or to `0` to disable pruning entirely.

Starting a background job also prunes opportunistically, so this command is only
needed to reclaim space sooner.
