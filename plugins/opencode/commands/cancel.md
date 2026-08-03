---
description: Cancel a running background opencode job by id.
argument-hint: "<job-id>"
disable-model-invocation: true
allowed-tools: Bash(node *)
---

Run this command and return stdout verbatim:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/opencode-companion.mjs" cancel --stdin <<'OPENCODE_ARGS'
$ARGUMENTS
OPENCODE_ARGS
```
