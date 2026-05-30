---
name: opencode-result-handling
description: Internal guidance for presenting opencode companion output back to the user.
disable-model-invocation: false
---

# opencode Result Handling

Use this skill after running an `opencode-companion` review or rescue command, when deciding how to present the result.

## Principles

- Return the opencode output verbatim. Do not summarize unless asked.
- For background jobs, report the job id and how to check status/result.
- If the user asks for analysis, clearly separate opencode's output from your own commentary.
- Never claim the review passed or failed unless opencode said so.
