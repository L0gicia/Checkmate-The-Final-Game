import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const archivePath = path.resolve(scriptDir, '../public/engine/FAIRY-STOCKFISH-SOURCE-1.1.12.tar.gz');
const patchPath = path.resolve(scriptDir, '../patches/fairy-stockfish-high-ground-b2e693ef.patch');
const probePath = path.resolve(scriptDir, 'probe-high-ground-wasm.mjs');
const sourceSha256 = '6fd0f6cbe78b3a245507c51b0fe99bb44a4ac354ea63ce2d9ae8855629cbee4d';
const patchSha256 = '658f9ad1b09b46da0fb7a8770d1e39805c3c3ca346a20bc2e91328857e0229e2';
const artifacts = {
  'stockfish.js': '47d1deae997fad23466c1697dd143146bd72c73f054493e42c6b7785ddf88891',
  'stockfish.wasm': 'ecaee7b0fef2dbe863c7924a3c97edfa2b160ed57fca5f6d754d547e072fbe99',
  'stockfish.worker.js': '067be484ac62f728b0dad28496997e5862f3c61f9091f59bb35d9d1b1ed14573',
};
const sha256 = (filePath) => createHash('sha256').update(readFileSync(filePath)).digest('hex');
const actualSourceSha256 = sha256(archivePath);
const actualPatchSha256 = sha256(patchPath);
if (actualSourceSha256 !== sourceSha256)
  throw new Error(`Pinned Fairy-Stockfish source archive hash mismatch: ${actualSourceSha256}.`);
if (actualPatchSha256 !== patchSha256)
  throw new Error(`High Ground source patch hash mismatch: ${actualPatchSha256}.`);

const emcc = spawnSync('emcc', ['--version'], { encoding: 'utf8' });
if (emcc.status !== 0) throw new Error(`Emscripten 2.0.26 is unavailable: ${emcc.stderr || emcc.error || 'emcc failed'}.`);
const compilerLine = emcc.stdout.split('\n')[0];
if (!compilerLine.includes('2.0.26 (5af6a110ee58ca4a6885fbcad830c92207fefea2)'))
  throw new Error(`Expected the pinned Emscripten 2.0.26 compiler, got: ${compilerLine}.`);
console.log(`Verified ${compilerLine}.`);
const probeNode = process.env.CHECKMATE_NODE_BINARY || process.execPath;
const nodeVersion = spawnSync(probeNode, ['--version'], { encoding: 'utf8' });
if (nodeVersion.status !== 0) throw new Error(`Probe Node is unavailable: ${nodeVersion.stderr || nodeVersion.error || 'node failed'}.`);
console.log(`Using ${probeNode} ${nodeVersion.stdout.trim()} for the generated worker probe.`);

const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'checkmate-high-ground-build-'));
const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...options });
  if (result.status !== 0)
    throw new Error(`${command} failed (${result.status ?? result.error}): ${(result.stderr || result.stdout || '').slice(-8_000)}`);
};

try {
  const sourceDir = path.join(tempRoot, 'source');
  run('mkdir', ['-p', sourceDir]);
  run('tar', ['-xzf', archivePath, '--strip-components=1', '-C', sourceDir]);
  run('patch', ['--batch', '--forward', '-p1', '-d', sourceDir, '-i', patchPath]);
  console.log(`Verified source archive ${actualSourceSha256} and patch ${actualPatchSha256}.`);
  run('make', ['-C', path.join(sourceDir, 'src'), 'emscripten_build', 'ARCH=wasm', 'embedded_nnue=no']);

  const artifactDir = path.join(sourceDir, 'src/emscripten/public');
  for (const [name, expectedSha256] of Object.entries(artifacts)) {
    const actual = sha256(path.join(artifactDir, name));
    if (actual !== expectedSha256) throw new Error(`${name} build hash mismatch: expected ${expectedSha256}, got ${actual}.`);
    console.log(`${name} SHA-256 ${actual}.`);
  }
  run(probeNode, [probePath, artifactDir]);
  console.log('Reproducible High Ground browser-WASM candidate build and UCI probe passed.');
  console.log('The candidate remains separate from the shipped app engine; shared gameplay integration is not enabled.');
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
