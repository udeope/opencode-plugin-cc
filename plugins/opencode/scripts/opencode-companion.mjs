#!/usr/bin/env node
// Thin CLI dispatcher for the opencode companion.
// Concern-specific logic lives in ./lib/*; this file wires actions to it.

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

import { parseFlags, parseInvocationArgs, shellSplit } from './lib/args.mjs';
import {
  READ_ONLY_AGENT,
  WRITE_AGENT,
  WRITE_WORDS,
  assertTrustedForWrite,
  findBinary,
  readAuth,
  runAuthCheck,
  runForeground,
  trustedWorkspaces,
} from './lib/oc.mjs';
import { buildReviewContext } from './lib/git.mjs';
import { findJob, isRunning, listJobs, looksLikeJobProcess, printJobStatus, pruneJobs, startJob } from './lib/jobs.mjs';
import { jobDir, logDir } from './lib/paths.mjs';
import { buildReviewPrompt } from './lib/prompts.mjs';

// Resolve symlinks before comparing: when invoked through an npm global bin
// symlink, argv[1] is the link path while import.meta.url is the real one.
const invokedAsScript = process.argv[1]
  && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;

if (invokedAsScript) {
  main().catch((error) => {
    console.error(`opencode-companion: ${error.message}`);
    process.exitCode = 1;
  });
}

// Read the invocation from stdin when `--stdin` is present. Slash commands feed
// the arguments through a quoted heredoc, so the shell never interprets what the
// user typed: quotes, backticks and `$(...)` reach the parser as plain text.
function readInvocation(argv) {
  const stdinIndex = argv.indexOf('--stdin');
  if (stdinIndex === -1) {
    return parseInvocationArgs(argv);
  }
  let text = '';
  try {
    text = fs.readFileSync(0, 'utf8').trim();
  } catch {
    text = '';
  }
  const rest = argv.filter((arg) => arg !== '--stdin');
  return [...rest, ...(text ? parseInvocationArgs([text]) : [])];
}

async function main() {
  const action = process.argv[2] || 'help';
  const args = readInvocation(process.argv.slice(3));

  switch (action) {
    case 'setup':
      return setup(args);
    case 'review':
      return runReview(args, false);
    case 'adversarial-review':
      return runReview(args, true);
    case 'rescue':
    case 'task':
      return runRescue(args);
    case 'status':
      return status(args);
    case 'result':
      return result(args);
    case 'cancel':
      return cancel(args);
    case 'prune':
      return prune(args);
    case 'help':
    default:
      return help();
  }
}

function setup(args) {
  const flags = parseFlags(args);
  const binary = findBinary('opencode');
  const auth = readAuth();
  let smoke = { status: 'unknown', ok: false, output: null, error: null };

  if (flags.authCheck) {
    const r = runAuthCheck();
    smoke = { status: r.ok ? 'ok' : 'failed', ok: r.ok, output: r.output, error: r.error };
  }

  const trusted = trustedWorkspaces();
  const ready = Boolean(binary.ok && auth.ok && (!flags.authCheck || smoke.ok));
  const payload = {
    ready,
    binary,
    auth: { ok: auth.ok, providers: auth.providers, error: auth.error },
    smokeTest: flags.authCheck ? { status: smoke.status, ok: smoke.ok, error: smoke.error } : { status: 'unknown', ok: false },
    trustedWorkspaces: trusted === null ? 'unrestricted' : trusted,
  };

  if (flags.json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  console.log(`opencode binary: ${binary.ok ? binary.path : `missing (${binary.error})`}`);
  console.log(`auth: ${auth.ok ? `ok (${auth.providers.join(', ')})` : `missing (${auth.error})`}`);
  console.log(`smoke test: ${flags.authCheck ? `${smoke.status}${smoke.error ? ` (${smoke.error})` : ''}` : 'skipped (pass --auth-check)'}`);
  console.log(`write gate: ${trusted === null ? 'unrestricted (set OPENCODE_COMPANION_TRUSTED to restrict)' : `${trusted.length} trusted workspace(s)`}`);
  console.log(`ready: ${ready}`);
}

// Build the `opencode run` argument vector for a given agent and prompt.
function buildAgentArgs(agent, prompt, flags) {
  const ocArgs = ['run', '--agent', agent];
  if (flags.json) ocArgs.push('--format', 'json');
  if (flags.model) ocArgs.push('--model', flags.model);
  if (flags.continueConversation) ocArgs.push('--continue');
  if (flags.conversation) ocArgs.push('--session', flags.conversation);
  ocArgs.push(prompt);
  return ocArgs;
}

async function runReview(args, adversarial) {
  const flags = parseFlags(args);
  const context = buildReviewContext(flags.base);
  const extra = flags.positional.join(' ').trim();
  const prompt = buildReviewPrompt({ adversarial, context, extra });
  const ocArgs = buildAgentArgs(READ_ONLY_AGENT, prompt, flags);

  if (flags.background) {
    return startJob(adversarial ? 'adversarial-review' : 'review', ocArgs);
  }

  return runForeground(ocArgs);
}

async function runRescue(args) {
  const flags = parseFlags(args);
  const task = flags.positional.join(' ').trim();
  if (!task && !flags.continueConversation && !flags.conversation) {
    throw new Error('rescue requires a task, --continue, or --session <id>');
  }

  // --read-only wins over both --write and the WRITE_WORDS heuristic, which
  // false-positives on phrases like "write a summary" or "update the docstring".
  const wantsWrite = !flags.readOnly && (flags.write || WRITE_WORDS.test(task));
  if (wantsWrite) {
    assertTrustedForWrite(process.cwd());
  }

  const agent = wantsWrite ? WRITE_AGENT : READ_ONLY_AGENT;
  const prompt = task || 'Continue the previous opencode session for this workspace.';
  const ocArgs = buildAgentArgs(agent, prompt, flags);

  if (flags.background) {
    return startJob('rescue', ocArgs);
  }

  return runForeground(ocArgs);
}

function status(args) {
  const flags = parseFlags(args);
  if (flags.positional[0]) {
    const { meta } = findJob(flags.positional[0]);
    printJobStatus(meta);
    return;
  }
  const jobs = listJobs();
  if (!jobs.length) {
    console.log('no jobs for this workspace');
    return;
  }
  for (const meta of jobs) {
    printJobStatus(meta);
  }
}

function result(args) {
  const flags = parseFlags(args);
  const { meta } = findJob(flags.positional[0]);
  process.stdout.write(fs.existsSync(meta.outPath) ? fs.readFileSync(meta.outPath, 'utf8') : '');
  const err = fs.existsSync(meta.errPath) ? fs.readFileSync(meta.errPath, 'utf8') : '';
  if (err.trim()) {
    process.stderr.write(err);
  }
}

function cancel(args) {
  const flags = parseFlags(args);
  const { meta } = findJob(flags.positional[0]);
  if (!isRunning(meta.pid)) {
    console.log(`${meta.id} is not running`);
    return;
  }
  if (!looksLikeJobProcess(meta.pid)) {
    console.log(`${meta.id} is not running (pid ${meta.pid} now belongs to another process)`);
    return;
  }
  process.kill(meta.pid, 'SIGTERM');
  console.log(`cancelled ${meta.id}`);
}

function prune(args) {
  parseFlags(args);
  const jobs = pruneJobs();
  console.log(`pruned ${jobs.removed} finished job(s)`);
}

function help() {
  console.log('usage: opencode-companion.mjs <setup|review|adversarial-review|rescue|status|result|cancel|prune> [args]');
}

export {
  assertTrustedForWrite,
  buildReviewContext,
  jobDir,
  logDir,
  parseFlags,
  parseInvocationArgs,
  shellSplit,
  trustedWorkspaces,
};
export { buildReviewPrompt } from './lib/prompts.mjs';
