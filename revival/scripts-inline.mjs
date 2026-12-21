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
let html = await readFile(resolve(dist, 'index.html'), 'utf8');
const script = html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
const style = html.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/);
if (!script || !style) throw new Error('Expected Vite bundles in index.html');
const js = await readFile(resolve(dist, script[1].replace(/^\//, '')), 'utf8');
const css = await readFile(resolve(dist, style[1].replace(/^\//, '')), 'utf8');
html = html.replace(style[0], `<style>\n${css}\n</style>`).replace(script[0], '').replace('</body>', `<script>\n${js}\n</script>\n</body>`);
await writeFile(resolve(dist, 'checkmate-offline.html'), html);
