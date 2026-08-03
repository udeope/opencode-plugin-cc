# Changelog

## 0.1.1

### Fixed
- `opencode-companion` now runs when invoked through its npm global bin symlink: the entry guard compared `import.meta.url` against the unresolved `argv[1]`, so every command exited 0 with no output. Covered by a regression test.
- OpenCode commands and the rescue agent now invoke the global `opencode-companion` binary instead of `node "${OPENCODE_COMPANION_ROOT:-.}/plugins/..."`, which broke outside the plugin checkout.

## 0.1.0

- Initial release.
- Multi-client support: Claude Code, Codex, and OpenCode.
- Read-only reviews and adversarial reviews via opencode's `plan` agent.
- Rescue tasks via the `build` agent, with `--continue` / `--session` and `--model`.
- Optional write gating via `OPENCODE_COMPANION_TRUSTED`.
- Background job management: status, result, cancel.
