# Changelog

## 0.1.3

### Added
- `prune` removes finished jobs older than the retention window, along with their saved output. Running jobs are never touched, whatever their age. Available as `/opencode:prune`, and run opportunistically whenever a background job starts, so job files no longer accumulate unbounded. The window defaults to 7 days; `OPENCODE_COMPANION_RETENTION_DAYS` changes it, and `0` disables pruning.

## 0.1.2

### Fixed
- Flags are no longer parsed out of the middle of a task. Slash commands hand the whole invocation over as one string, so `parseFlags` scanned the task text too: "explain what the `--write` flag does" silently escalated to the `build` agent *and* lost the word from the prompt, while "document the `--model` option" swallowed the next word as a model name. Flags are now only read before the first positional token, or before an explicit `--`.
- Command templates pass their arguments through a quoted heredoc into `--stdin` instead of interpolating `"$ARGUMENTS"` into the shell. Quotes, backticks and `$(...)` in a task now reach the parser as plain text rather than being evaluated by the shell.
- `status`, `result` and `cancel` validate the job id against the format `startJob` mints. `path.join` previously resolved a caller-supplied `../../elsewhere` out of the job directory, and `result` would then print any file named by the `outPath` it found there.
- `cancel` confirms the recorded pid still belongs to an opencode process before signalling it, so a recycled pid from a long-finished job is no longer a stray `SIGTERM` at whatever inherited the number.

### Added
- `--read-only` for `rescue`, which forces the `plan` agent over both `--write` and the write-verb heuristic. The heuristic is English-only and matches whole words, so it both misses other languages and false-positives on phrasing like "write a summary".

### Removed
- Unused `WRITE_FLAGS` export.

## 0.1.1

### Fixed
- The `opencode-rescue` subagent answered tasks itself instead of delegating them, so callers got Claude's reply believing it came from opencode. Its frontmatter now restricts it to `Bash` and pins `maxTurns: 2` (one turn to forward, one to relay), and the body forbids answering directly.
- `plugin.json` and `marketplace.json` were left at 0.1.0 while `package.json` moved to 0.1.1, so `claude plugin update` saw no new version.
- `opencode-companion` now runs when invoked through its npm global bin symlink: the entry guard compared `import.meta.url` against the unresolved `argv[1]`, so every command exited 0 with no output. Covered by a regression test.
- OpenCode commands and the rescue agent now invoke the global `opencode-companion` binary instead of `node "${OPENCODE_COMPANION_ROOT:-.}/plugins/..."`, which broke outside the plugin checkout.

## 0.1.0

- Initial release.
- Multi-client support: Claude Code, Codex, and OpenCode.
- Read-only reviews and adversarial reviews via opencode's `plan` agent.
- Rescue tasks via the `build` agent, with `--continue` / `--session` and `--model`.
- Optional write gating via `OPENCODE_COMPANION_TRUSTED`.
- Background job management: status, result, cancel.
