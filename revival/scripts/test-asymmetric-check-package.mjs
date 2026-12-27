import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const archivePath = path.resolve(scriptDir, '../public/engine/FAIRY-STOCKFISH-SOURCE-1.1.12.tar.gz');
const patchPath = path.resolve(scriptDir, '../patches/fairy-stockfish-whitecheck-b2e693ef.patch');
const probePath = path.resolve(scriptDir, 'test-asymmetric-check-native.mjs');
const archiveSha256 = '6fd0f6cbe78b3a245507c51b0fe99bb44a4ac354ea63ce2d9ae8855629cbee4d';
const actualSha256 = createHash('sha256').update(readFileSync(archivePath)).digest('hex');
if (actualSha256 !== archiveSha256)
  throw new Error(`Pinned Fairy-Stockfish source archive hash mismatch: ${actualSha256}.`);

const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'whitecheck-package-'));
const run = (command, args, env = process.env) => {
  const result = spawnSync(command, args, { encoding: 'utf8', env });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0)
    throw new Error(`${command} exited with ${result.status ?? result.error}.`);
};

try {
  run('tar', ['-xzf', archivePath, '--strip-components=1', '-C', tempRoot]);
  run('patch', ['--batch', '--forward', '-p1', '-d', tempRoot, '-i', patchPath]);
  console.log(`Verified and patched Fairy-Stockfish source archive SHA-256 ${actualSha256}.`);
  const env = {
    ...process.env,
    FAIRY_STOCKFISH_SOURCE_DIR: path.join(tempRoot, 'src'),
    FAIRY_STOCKFISH_BUILTIN_VARIANT: '1',
  };
  run(process.execPath, [probePath], env);
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
