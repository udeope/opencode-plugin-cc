// Background job lifecycle: spawn detached opencode runs, track metadata, inspect state.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

import { jobDir } from './paths.mjs';

// Ids are minted by startJob as `<epoch-ms>-<6 hex>`. Validating on the way back
// in keeps a caller-supplied id from escaping the job directory: `path.join`
// happily resolves `../../elsewhere/file` into a read outside it.
const JOB_ID_PATTERN = /^\d+-[0-9a-f]{6}$/;

function startJob(kind, ocArgs) {
  const dir = jobDir();
  fs.mkdirSync(dir, { recursive: true });
  const id = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const outPath = path.join(dir, `${id}.out`);
  const errPath = path.join(dir, `${id}.err`);
  const metaPath = path.join(dir, `${id}.json`);
  const outFd = fs.openSync(outPath, 'a');
  const errFd = fs.openSync(errPath, 'a');
  const child = spawn('opencode', ocArgs, {
    detached: true,
    stdio: ['ignore', outFd, errFd],
  });
  child.unref();
  fs.closeSync(outFd);
  fs.closeSync(errFd);

  const meta = {
    id,
    kind,
    pid: child.pid,
    cwd: process.cwd(),
    startedAt: new Date().toISOString(),
    args: ocArgs,
    outPath,
    errPath,
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
  console.log(`started ${kind} job ${id}`);
  console.log(`status: opencode-companion status ${id}`);
  console.log(`result: opencode-companion result ${id}`);
}

function listJobs() {
  const dir = jobDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));
}

function findJob(id) {
  if (!id) throw new Error('job id is required');
  if (!JOB_ID_PATTERN.test(id)) throw new Error(`invalid job id: ${id}`);
  const dir = jobDir();
  const metaPath = path.join(dir, `${id}.json`);
  if (!fs.existsSync(metaPath)) throw new Error(`job not found: ${id}`);
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  return { dir, meta, metaPath };
}

function isRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

// A finished job's pid can be recycled by the OS, and cancel would then signal
// whatever inherited the number. Confirm the process still looks like the run we
// started before signalling it.
// ponytail: matches on the command line, so a *different* opencode process that
// took the same pid would still pass. Compare process start times if that ever
// stops being good enough.
function looksLikeJobProcess(pid) {
  const result = spawnSync('ps', ['-o', 'args=', '-p', String(pid)], { encoding: 'utf8' });
  if (result.status !== 0) return false;
  return result.stdout.includes('opencode');
}

function printJobStatus(meta) {
  console.log(`${meta.id}\t${meta.kind}\tpid=${meta.pid}\t${isRunning(meta.pid) ? 'running' : 'finished'}\t${meta.startedAt}`);
}

export { JOB_ID_PATTERN, findJob, isRunning, listJobs, looksLikeJobProcess, printJobStatus, startJob };
