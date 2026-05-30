---
description: Check local opencode CLI availability and optional authentication smoke test.
agent: build
---

Run this command from the current workspace and return stdout verbatim:

```bash
node "${OPENCODE_COMPANION_ROOT:-.}/plugins/opencode/scripts/opencode-companion.mjs" setup "$ARGUMENTS"
```

Do not modify files.
