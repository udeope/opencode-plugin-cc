---
description: Delegate a rescue/diagnosis task to the opencode CLI (read-only by default).
argument-hint: "[--background] [--write|--read-only] [--continue] [--session <id>] [--model <p/m>] <task>"
disable-model-invocation: true
allowed-tools: Bash(node *)
---

Run this command and return stdout verbatim:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/opencode-companion.mjs" rescue --stdin <<'OPENCODE_ARGS'
$ARGUMENTS
OPENCODE_ARGS
```

Read-only tasks run on opencode's `plan` agent. Tasks that imply file changes
(or `--write`) run on the `build` agent; `--read-only` forces the `plan` agent
whatever the task says. If `OPENCODE_COMPANION_TRUSTED` is set, writes are only
allowed under a listed workspace.

Flags are only read before the task text, so a task that mentions a flag by name
stays part of the prompt instead of turning into one.
