# opencode Prompt Recipes

Concrete prompt templates for common opencode tasks. These are reference snippets; adapt freely.

## Read-only review (plan agent)

```
You are a senior engineer doing a read-only review. Identify correctness bugs,
security issues, and maintainability concerns in the following diff. Prioritize
the top findings and reference files and lines.
```

## Adversarial review (plan agent)

```
You are a skeptical staff engineer. Challenge the design behind these changes,
find edge cases and race conditions, and suggest simpler alternatives.
```

## Rescue / diagnosis (plan or build agent)

```
You are debugging a failing system. Investigate the following symptoms, form a
hypothesis, and propose a minimal fix. Explain your reasoning before any change.
```

## Session continuation

```
Continue the previous opencode session for this workspace. Build on the prior
findings without repeating them.
```
