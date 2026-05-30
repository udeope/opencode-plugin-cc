---
name: opencode-cli-runtime
description: Runtime contract for the opencode CLI companion used by the opencode plugin in OpenCode.
---

# opencode CLI Runtime (OpenCode host)

Use this skill when the user asks to delegate review, rescue, status, or setup work to the local `opencode` CLI.

The plugin delegates to `opencode-companion`, which wraps the local `opencode` executable at `plugins/opencode/scripts/opencode-companion.mjs` relative to the plugin root.

## Commands

- Setup: `node plugins/opencode/scripts/opencode-companion.mjs setup [--json] [--auth-check]`
- Review: `node plugins/opencode/scripts/opencode-companion.mjs review [--background] [--base <ref>] [--model <p/m>] [extra instructions]`
- Rescue: `node plugins/opencode/scripts/opencode-companion.mjs rescue [--background] [--write] [--continue] [--session <id>] <task>`
- Status/Result/Cancel: `node plugins/opencode/scripts/opencode-companion.mjs <status|result|cancel> [job-id]`

## Operating rules

- Return `opencode-companion` output verbatim.
- Reviews run read-only on the `plan` agent. Rescue defaults to `plan`; pass `--write` (or use write verbs) to run on the `build` agent.
- Keep prompts explicit and self-contained; each invocation is one-shot without `--continue` / `--session`.
