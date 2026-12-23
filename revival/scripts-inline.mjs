import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const root = new URL('.', import.meta.url).pathname;
const dist = resolve(root, 'dist');
const wasmName = 'stockfish-19-lite-single.wasm';
const expectedWasmSha256 = 'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de';
for (const path of [resolve(root, 'public/engine', wasmName), resolve(dist, 'engine', wasmName)]) {
  const wasm = await readFile(path).catch(() => { throw new Error(`Required Stockfish WASM is missing: ${path}`); });
  const hash = createHash('sha256').update(wasm).digest('hex');
  if (hash !== expectedWasmSha256) throw new Error(`Stockfish WASM hash mismatch at ${path}: ${hash}`);
}
const fairyArtifacts = [
  ['engine/fairy-stockfish-1.1.12/stockfish.js', '9080a62e3133e50da0c47b88b186d9c29ed37cc5129401bdeed8bffb5b9a4ca9'],
  ['engine/fairy-stockfish-1.1.12/stockfish.wasm', '7cea742b8ca1a324fbc500f89112f168134cf68eb49475df23be6c42336255c6'],
  ['engine/fairy-stockfish-1.1.12/stockfish.worker.js', '067be484ac62f728b0dad28496997e5862f3c61f9091f59bb35d9d1b1ed14573'],
  ['engine/FAIRY-STOCKFISH-SOURCE-1.1.12.tar.gz', '6fd0f6cbe78b3a245507c51b0fe99bb44a4ac354ea63ce2d9ae8855629cbee4d'],
  ['coi-serviceworker.js', 'c0b2064b88d6bf84da330ac87ffb2b19b7775e142fe0d6f3e00219708db9c370'],
];
for (const [relative, expected] of fairyArtifacts) {
  const wasm = await readFile(resolve(dist, relative)).catch(() => { throw new Error(`Required pinned Fairy-Stockfish artifact is missing: ${relative}`); });
  const hash = createHash('sha256').update(wasm).digest('hex');
  if (hash !== expected) throw new Error(`Fairy-Stockfish artifact hash mismatch at ${relative}: ${hash}`);
}
let html = await readFile(resolve(dist, 'index.html'), 'utf8');
const script = html.match(/<script type="module"[^>]+src="([^"]+)"[^>]*><\/script>/);
const style = html.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/);
if (!script || !style) throw new Error('Expected Vite bundles in index.html');
const js = await readFile(resolve(dist, script[1].replace(/^\//, '')), 'utf8');
const css = await readFile(resolve(dist, style[1].replace(/^\//, '')), 'utf8');
html = html.replace(style[0], `<style>\n${css}\n</style>`).replace(script[0], '').replace('</body>', `<script>\n${js}\n</script>\n</body>`);
await writeFile(resolve(dist, 'checkmate-offline.html'), html);
