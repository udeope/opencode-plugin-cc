---
description: Delegate a read-only code review of local changes to the opencode CLI.
agent: build
---

Run this command and return stdout verbatim:

```bash
node "${OPENCODE_COMPANION_ROOT:-.}/plugins/opencode/scripts/opencode-companion.mjs" review "$ARGUMENTS"
```

Do not modify files. Return the opencode output as-is.
