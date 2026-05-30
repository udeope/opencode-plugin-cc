// Interaction with the local `opencode` CLI: binary discovery, auth inspection,
// read-only/write agent selection, optional trusted-workspace gating, and launch.
//
// opencode has no `--sandbox` flag like Antigravity's `agy`. Read-only work is
// delegated to the built-in `plan` agent (no file modifications); write work uses
// the built-in `build` agent (full read/write/execute).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const WRITE_WORDS = /\b(fix|apply|change|modify|edit|write|implement|update|patch|repair|refactor|create|delete|remove|rename)\b/i;
const READ_ONLY_AGENT = 'plan';
const WRITE_AGENT = 'build';

function stripAnsi(text) {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[[0-9;]*m/g, '');
}

function findBinary(name) {
  const result = spawnSync('which', [name], { encoding: 'utf8' });
  if (result.status === 0) {
    return { ok: true, path: result.stdout.trim() };
  }
  return { ok: false, path: null, error: result.stderr.trim() || `${name} not found in PATH` };
}

// Parse `opencode auth list` output into a list of configured provider names.
// opencode auth list can exit non-zero in some environments while still printing
// credentials, so detection relies on the parsed provider lines, not the exit code.
function readAuth() {
  const result = spawnSync('opencode', ['auth', 'list'], { encoding: 'utf8', timeout: 15000 });
  if (result.error) {
    return { ok: false, providers: [], error: result.error.message };
  }
  const output = stripAnsi(`${result.stdout || ''}${result.stderr || ''}`);
  const providers = output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('●') || line.startsWith('*'))
    .map((line) => line.replace(/^[●*]\s*/, '').trim())
    .filter(Boolean);
  const error = providers.length
    ? null
    : (result.status !== 0 ? `opencode auth list exited ${result.status}` : 'no credentials configured');
  return { ok: providers.length > 0, providers, error };
}

// Smoke test: ask opencode (read-only) to reply "OK". Confirms a model is reachable.
function runAuthCheck() {
  const result = spawnSync('opencode', ['run', '--agent', READ_ONLY_AGENT, 'Reply with only OK'], {
    encoding: 'utf8',
    timeout: 60000,
  });
  const output = stripAnsi(`${result.stdout || ''}${result.stderr || ''}`).trim();
  return {
    status: result.status,
    ok: result.status === 0 && /\bOK\b/.test(output),
    output,
    error: result.error?.message || (result.status === 0 ? null : `exit ${result.status}`),
  };
}

// opencode has no native trusted-workspace concept. The companion supports an
// optional allowlist via OPENCODE_COMPANION_TRUSTED (path-delimited). When unset,
// writes are unrestricted (opencode's own `build` agent still enforces its
// permission model).
function trustedWorkspaces() {
  const raw = process.env.OPENCODE_COMPANION_TRUSTED;
  if (!raw) return null;
  return raw.split(path.delimiter).map((entry) => entry.trim()).filter(Boolean);
}

function assertTrustedForWrite(cwd) {
  const list = trustedWorkspaces();
  if (list === null) return; // no allowlist configured -> allow
  const realCwd = fs.realpathSync(cwd);
  const trusted = list
    .map((workspace) => path.resolve(workspace.replace(/^~(?=$|\/|\\)/, os.homedir())))
    .map((workspace) => {
      try {
        return fs.realpathSync(workspace);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  const ok = trusted.some((trustedPath) => realCwd === trustedPath || realCwd.startsWith(trustedPath + path.sep));
  if (!ok) {
    throw new Error(`write denied: ${realCwd} is not under any OPENCODE_COMPANION_TRUSTED workspace`);
  }
}

function runForeground(args) {
  const child = spawn('opencode', args, { stdio: 'inherit' });
  child.on('error', (error) => {
    console.error(`failed to start opencode: ${error.message}`);
    process.exitCode = 1;
  });
  child.on('exit', (code, signal) => {
    if (signal) {
      process.exitCode = 1;
      console.error(`opencode terminated by ${signal}`);
    } else {
      process.exitCode = code ?? 1;
    }
  });
}

export {
  READ_ONLY_AGENT,
  WRITE_AGENT,
  WRITE_WORDS,
  assertTrustedForWrite,
  findBinary,
  readAuth,
  runAuthCheck,
  runForeground,
  stripAnsi,
  trustedWorkspaces,
};
