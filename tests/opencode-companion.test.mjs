import assert from 'node:assert/strict';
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
