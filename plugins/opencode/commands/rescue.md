---
description: Delegate a rescue/diagnosis task to the opencode CLI (read-only by default).
argument-hint: "[--background] [--write] [--continue] [--session <id>] [--model <p/m>] <task>"
disable-model-invocation: true
allowed-tools: Bash(node *)
---

Run this command and return stdout verbatim:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/opencode-companion.mjs" rescue "$ARGUMENTS"
```

Read-only tasks run on opencode's `plan` agent. Tasks that imply file changes
(or `--write`) run on the `build` agent. If `OPENCODE_COMPANION_TRUSTED` is set,
writes are only allowed under a listed workspace.
