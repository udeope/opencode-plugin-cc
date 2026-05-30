# Changelog

## 0.1.0

- Initial release.
- Multi-client support: Claude Code, Codex, and OpenCode.
- Read-only reviews and adversarial reviews via opencode's `plan` agent.
- Rescue tasks via the `build` agent, with `--continue` / `--session` and `--model`.
- Optional write gating via `OPENCODE_COMPANION_TRUSTED`.
- Background job management: status, result, cancel.
