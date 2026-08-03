---
description: Show the saved output for a specific opencode job id.
argument-hint: "<job-id>"
disable-model-invocation: true
allowed-tools: Bash(node *)
---

Run this command and return stdout verbatim:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/opencode-companion.mjs" result --stdin <<'OPENCODE_ARGS'
$ARGUMENTS
OPENCODE_ARGS
```
