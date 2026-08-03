---
description: Delegate a read-only code review of local changes to the opencode CLI.
argument-hint: "[--base <ref>] [--background] [--model <p/m>] [extra instructions]"
disable-model-invocation: true
allowed-tools: Bash(node *)
---

Run this command and return stdout verbatim:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/opencode-companion.mjs" review --stdin <<'OPENCODE_ARGS'
$ARGUMENTS
OPENCODE_ARGS
```

Do not modify files. Return the opencode output as-is.
