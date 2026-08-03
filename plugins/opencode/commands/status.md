---
description: Show status of background opencode jobs for this workspace.
argument-hint: "[job-id]"
disable-model-invocation: true
allowed-tools: Bash(node *)
---

Run this command and return stdout verbatim:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/opencode-companion.mjs" status --stdin <<'OPENCODE_ARGS'
$ARGUMENTS
OPENCODE_ARGS
```
