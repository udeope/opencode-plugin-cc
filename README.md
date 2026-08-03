# opencode-plugin-cc

Multi-client companion plugin that delegates code review and rescue workflows to the local [opencode](https://opencode.ai) CLI from Claude Code, Codex, and OpenCode.

## What it does

- Delegates **read-only code review** of your local changes to `opencode` (the `plan` agent).
- Runs an **adversarial review** for design-level scrutiny.
- Sends **rescue/diagnosis tasks** to `opencode`, read-only by default; write tasks use the `build` agent.
- Manages **background jobs** (status, result, cancel) per workspace.

All work runs through your local `opencode` install, honoring your existing opencode auth and config.

## How it differs from `agy`

This plugin mirrors the structure of [`agy-plugin-cc`](https://github.com/udeope/agy-plugin-cc) but targets the `opencode` CLI. Key adaptations:

| Concern | `agy` (Antigravity) | `opencode` |
| --- | --- | --- |
| Read-only mode | `--sandbox` flag | `--agent plan` (no file modifications) |
| Write mode | drop `--sandbox` | `--agent build` (full read/write/execute) |
| One-shot prompt | `--print <prompt>` | `run <prompt>` |
| Resume | `--continue` / `--conversation` | `--continue` / `--session <id>` |
| Write gate | Antigravity `trustedWorkspaces` | optional `OPENCODE_COMPANION_TRUSTED` |

## Requirements

- A working local `opencode` executable in your `PATH`.
- At least one opencode provider configured (`opencode auth login`).
- Node.js >= 18.

## Install

### Claude Code

```bash
claude plugin marketplace add udeope/opencode-plugin-cc
claude plugin install opencode@opencode-plugin-cc
```

For local development from a clone:

```bash
claude plugin marketplace add .
claude plugin install opencode@opencode-plugin-cc
```

Then verify:

```bash
/opencode:setup --auth-check
```

## Commands

| Command | Description |
| --- | --- |
| `/opencode:setup` | Check `opencode` availability and optional auth smoke test. |
| `/opencode:review` | Read-only review of local changes (`plan` agent). |
| `/opencode:adversarial-review` | Adversarial, design-focused review. |
| `/opencode:rescue` | Delegate a rescue/diagnosis task (read-only by default; `build` agent for writes). |
| `/opencode:status` | Show background job status. |
| `/opencode:result` | Show saved output for a job id. |
| `/opencode:cancel` | Cancel a running job. |
| `/opencode:prune` | Remove finished jobs past the retention window. |

## Read-only vs write

opencode has no `--sandbox` flag. Read-only work runs on the built-in **`plan`** agent (no file modifications). A rescue task runs on the **`build`** agent (full read/write/execute) when you pass `--write` or the task contains a write verb (fix, apply, edit, implement, refactor, create, delete, ...).

Pass `--read-only` to force the `plan` agent regardless. The write-verb list is English-only and matches whole words, so it both misses other languages and fires on innocent phrasing like "write a summary" — `--read-only` is the way to settle it.

"Read-only" means the agent does not modify files. It can still run shell commands, so it is not a sandbox.

Flags are only recognised before the task text (or before a `--` separator). A task that mentions a flag by name, as in "explain what the `--write` flag does", stays part of the prompt instead of becoming one.

### Optional write gate

Set `OPENCODE_COMPANION_TRUSTED` to a path-delimited list of directories to restrict writes to those workspaces:

```bash
export OPENCODE_COMPANION_TRUSTED="$HOME/projects/app:$HOME/work"
```

When unset, writes are unrestricted and opencode's own `build` permission model applies.

## Background jobs

Pass `--background` to `review`, `adversarial-review`, or `rescue` to run without blocking.
Job metadata and logs are stored under a per-workspace directory
(`$OPENCODE_COMPANION_DATA`, then `$CLAUDE_PLUGIN_DATA`, then the OS temp dir).

Finished jobs are cleaned up after 7 days. Starting a background job prunes
opportunistically, and `/opencode:prune` reclaims space sooner. Running jobs are
never removed, whatever their age. Set `OPENCODE_COMPANION_RETENTION_DAYS` to
change the window, or to `0` to keep everything.

## Other options

- `--base <ref>` — include a diff against a base ref in the review context.
- `--model <provider/model>` — override the opencode model for a single run.
- `--continue` / `--session <id>` — resume an opencode session for iterative rescue.
- `--json` — request opencode's raw JSON event stream (`--format json`).

## License

Apache-2.0
