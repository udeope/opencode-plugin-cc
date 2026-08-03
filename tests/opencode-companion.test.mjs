import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

import {
  assertTrustedForWrite,
  buildReviewContext,
  buildReviewPrompt,
  parseFlags,
  parseInvocationArgs,
  shellSplit,
  trustedWorkspaces,
} from '../plugins/opencode/scripts/opencode-companion.mjs';
import { JOB_ID_PATTERN, findJob } from '../plugins/opencode/scripts/lib/jobs.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..');
const companion = path.join(repoRoot, 'plugins', 'opencode', 'scripts', 'opencode-companion.mjs');

test('parseFlags parses review flags and positionals', () => {
  const flags = parseFlags(['--background', '--base', 'main', 'extra', 'words']);
  assert.equal(flags.background, true);
  assert.equal(flags.base, 'main');
  assert.deepEqual(flags.positional, ['extra', 'words']);
});

test('parseFlags parses model and session', () => {
  const flags = parseFlags(['--model', 'anthropic/claude-sonnet-4-6', '--session', 'abc123', 'do', 'thing']);
  assert.equal(flags.model, 'anthropic/claude-sonnet-4-6');
  assert.equal(flags.conversation, 'abc123');
  assert.deepEqual(flags.positional, ['do', 'thing']);
});

test('parseFlags treats --conversation as an alias for --session', () => {
  const flags = parseFlags(['--conversation', 'xyz']);
  assert.equal(flags.conversation, 'xyz');
});

test('parseInvocationArgs splits a single quoted string', () => {
  const args = parseInvocationArgs(['--base main "two words"']);
  assert.deepEqual(args, ['--base', 'main', 'two words']);
});

test('shellSplit handles quotes', () => {
  const tokens = shellSplit('a "b c" d');
  assert.deepEqual(tokens, ['a', 'b c', 'd']);
});

test('parseFlags stops reading flags at the first positional', () => {
  const flags = parseFlags(parseInvocationArgs(['explain what the --write flag does']));
  assert.equal(flags.write, false, 'a flag named inside the task must not be consumed');
  assert.equal(flags.positional.join(' '), 'explain what the --write flag does');
});

test('parseFlags does not let a task steal the --model value', () => {
  const flags = parseFlags(parseInvocationArgs(['document the --model option and its values']));
  assert.equal(flags.model, null);
  assert.equal(flags.positional.join(' '), 'document the --model option and its values');
});

test('parseFlags still reads leading flags before the task', () => {
  const flags = parseFlags(parseInvocationArgs(['--background --write fix the parser']));
  assert.equal(flags.background, true);
  assert.equal(flags.write, true);
  assert.equal(flags.positional.join(' '), 'fix the parser');
});

test('parseFlags treats everything after -- as positional', () => {
  const flags = parseFlags(['--write', '--', '--background', 'text']);
  assert.equal(flags.write, true);
  assert.equal(flags.background, false);
  assert.deepEqual(flags.positional, ['--background', 'text']);
});

test('parseFlags parses --read-only', () => {
  assert.equal(parseFlags(['--read-only']).readOnly, true);
  assert.equal(parseFlags(['--readonly']).readOnly, true);
  assert.equal(parseFlags(['--write']).readOnly, false);
});

test('findJob rejects ids that escape the job directory', () => {
  assert.throws(() => findJob('../../../../tmp/probe'), /invalid job id/);
  assert.throws(() => findJob('not-a-job-id'), /invalid job id/);
});

test('JOB_ID_PATTERN accepts the ids startJob mints', () => {
  assert.match(`${Date.now()}-a1b2c3`, JOB_ID_PATTERN);
});

test('reads the invocation from stdin when --stdin is passed', () => {
  const res = spawnSync(process.execPath, [companion, 'status', '--stdin'], {
    encoding: 'utf8',
    input: 'definitely-not-a-job-id',
  });
  assert.match(`${res.stdout}${res.stderr}`, /invalid job id: definitely-not-a-job-id/);
});

test('stdin invocation is not interpreted by the shell', () => {
  const hostile = 'status "; echo INJECTED; "';
  const res = spawnSync(process.execPath, [companion, 'status', '--stdin'], {
    encoding: 'utf8',
    input: hostile,
  });
  assert.doesNotMatch(`${res.stdout}${res.stderr}`, /INJECTED/);
});

test('trustedWorkspaces is null when env var unset', () => {
  const prev = process.env.OPENCODE_COMPANION_TRUSTED;
  delete process.env.OPENCODE_COMPANION_TRUSTED;
  assert.equal(trustedWorkspaces(), null);
  if (prev !== undefined) process.env.OPENCODE_COMPANION_TRUSTED = prev;
});

test('assertTrustedForWrite is a no-op when no allowlist configured', () => {
  const prev = process.env.OPENCODE_COMPANION_TRUSTED;
  delete process.env.OPENCODE_COMPANION_TRUSTED;
  assert.doesNotThrow(() => assertTrustedForWrite(process.cwd()));
  if (prev !== undefined) process.env.OPENCODE_COMPANION_TRUSTED = prev;
});

test('buildReviewContext returns a string', () => {
  const context = buildReviewContext(null);
  assert.equal(typeof context, 'string');
});

test('buildReviewPrompt includes context and extra', () => {
  const prompt = buildReviewPrompt({ adversarial: false, context: 'CTX', extra: 'EXTRA' });
  assert.match(prompt, /CTX/);
  assert.match(prompt, /EXTRA/);
});

test('runs when invoked through a symlinked bin (npm global install)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oc-test-'));
  try {
    const link = path.join(dir, 'opencode-companion');
    fs.symlinkSync(companion, link);
    const res = spawnSync(process.execPath, [link, 'help'], { encoding: 'utf8' });
    assert.equal(res.status, 0);
    assert.match(res.stdout, /usage: opencode-companion\.mjs/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
