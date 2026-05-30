---
description: Delegate a rescue/diagnosis task to the opencode CLI (read-only by default).
agent: build
---

Run this command and return stdout verbatim:

```bash
node "${OPENCODE_COMPANION_ROOT:-.}/plugins/opencode/scripts/opencode-companion.mjs" rescue "$ARGUMENTS"
```

If the task implies file changes, pass --write. When OPENCODE_COMPANION_TRUSTED is set, writes are only allowed under a listed workspace.
