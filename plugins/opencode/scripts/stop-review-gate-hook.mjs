#!/usr/bin/env node
// Stop-review-gate hook: optional automatic review reminder.
// Reads hook payload from stdin and emits a gentle nudge to run a review
// before ending a session when uncommitted changes exist.

import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function hasUncommittedChanges() {
  const result = spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8', timeout: 5000 });
  return result.status === 0 && result.stdout.trim().length > 0;
}

function main() {
  const raw = readStdin();
  try {
    if (raw) JSON.parse(raw);
  } catch {
    // ignore malformed payloads
  }

  if (!hasUncommittedChanges()) {
    return;
  }

  const reviewCommand = 'opencode-companion review';
  const message = `You have uncommitted changes. Consider running \`${reviewCommand}\` (or /opencode:review) before wrapping up.`;
  process.stdout.write(JSON.stringify({ systemMessage: message }) + '\n');
}

main();
