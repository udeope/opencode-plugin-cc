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
  jobDir,
  parseFlags,
  parseInvocationArgs,
  shellSplit,
  trustedWorkspaces,
} from '../plugins/opencode/scripts/opencode-companion.mjs';
import { JOB_ID_PATTERN, findJob, pruneJobs } from '../plugins/opencode/scripts/lib/jobs.mjs';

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

test('pruneJobs removes finished jobs past the window and keeps the rest', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oc-prune-'));
  const prev = process.env.OPENCODE_COMPANION_DATA;
  process.env.OPENCODE_COMPANION_DATA = dir;
  try {
    const jobs = jobDir();
    fs.mkdirSync(jobs, { recursive: true });
    const day = 24 * 60 * 60 * 1000;

    const write = (id, startedAt, pid) => {
      const outPath = path.join(jobs, `${id}.out`);
      const errPath = path.join(jobs, `${id}.err`);
      fs.writeFileSync(outPath, 'out');
      fs.writeFileSync(errPath, '');
      fs.writeFileSync(path.join(jobs, `${id}.json`),
        JSON.stringify({ id, kind: 'review', pid, startedAt, outPath, errPath }));
    };

    // Old and finished: pid 999999 is not a live process.
    write('1000000000000-aaaaaa', new Date(Date.now() - 30 * day).toISOString(), 999999);
    // Old but still running: our own pid, so it must survive.
    write('1000000000001-bbbbbb', new Date(Date.now() - 30 * day).toISOString(), process.pid);
    // Recent and finished: inside the window, must survive.
    write('1000000000002-cccccc', new Date(Date.now() - day).toISOString(), 999999);

    assert.equal(pruneJobs().removed, 1);
    assert.equal(fs.existsSync(path.join(jobs, '1000000000000-aaaaaa.json')), false);
    assert.equal(fs.existsSync(path.join(jobs, '1000000000000-aaaaaa.out')), false, 'output goes with it');
    assert.equal(fs.existsSync(path.join(jobs, '1000000000001-bbbbbb.json')), true, 'running job survives');
    assert.equal(fs.existsSync(path.join(jobs, '1000000000002-cccccc.json')), true, 'recent job survives');
  } finally {
    if (prev === undefined) delete process.env.OPENCODE_COMPANION_DATA;
    else process.env.OPENCODE_COMPANION_DATA = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('pruneJobs is disabled when the retention window is zero', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oc-prune-off-'));
  const prevData = process.env.OPENCODE_COMPANION_DATA;
  const prevDays = process.env.OPENCODE_COMPANION_RETENTION_DAYS;
  process.env.OPENCODE_COMPANION_DATA = dir;
  process.env.OPENCODE_COMPANION_RETENTION_DAYS = '0';
  try {
    const jobs = jobDir();
    fs.mkdirSync(jobs, { recursive: true });
    fs.writeFileSync(path.join(jobs, '1000000000000-aaaaaa.json'),
      JSON.stringify({ id: '1000000000000-aaaaaa', pid: 999999, startedAt: '2000-01-01T00:00:00Z' }));
    assert.equal(pruneJobs().removed, 0);
    assert.equal(fs.existsSync(path.join(jobs, '1000000000000-aaaaaa.json')), true);
  } finally {
    if (prevData === undefined) delete process.env.OPENCODE_COMPANION_DATA;
    else process.env.OPENCODE_COMPANION_DATA = prevData;
    if (prevDays === undefined) delete process.env.OPENCODE_COMPANION_RETENTION_DAYS;
    else process.env.OPENCODE_COMPANION_RETENTION_DAYS = prevDays;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
