import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const nodeRequire = createRequire(import.meta.url);

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const artifactDir = path.resolve(scriptDir, '../public/engine/fairy-stockfish-1.1.12');
const probeDir = await mkdtemp(path.join(tmpdir(), 'checkmate-asymcheck-'));
let engine;

try {
  for (const name of ['stockfish.js', 'stockfish.worker.js', 'stockfish.wasm']) {
    await copyFile(path.join(artifactDir, name), path.join(probeDir, name));
  }
  const mainFile = path.join(probeDir, 'stockfish.js');
  const source = await readFile(mainFile, 'utf8');
  const context = {
    console, setTimeout, clearTimeout, WebAssembly, TextDecoder, TextEncoder,
    Uint8Array, ArrayBuffer, SharedArrayBuffer, performance, process, require: nodeRequire,
    __filename: mainFile, __dirname: probeDir,
  };
  context.global = context;
  context.globalThis = context;
  const factory = vm.runInNewContext(`${source}\nStockfish`, context, { filename: mainFile });
  engine = await factory({ mainScriptUrlOrBlob: mainFile });

  const lines = [];
  const waiters = [];
  engine.addMessageListener((rawLine) => {
    const line = String(rawLine);
    const index = waiters.findIndex((waiter) => waiter.predicate(line));
    if (index >= 0) {
      const [waiter] = waiters.splice(index, 1);
      clearTimeout(waiter.timeout);
      waiter.resolve(line);
    } else lines.push(line);
  });
  const waitFor = (predicate) => new Promise((resolve, reject) => {
    const readyIndex = lines.findIndex(predicate);
    if (readyIndex >= 0) { resolve(lines.splice(readyIndex, 1)[0]); return; }
    const waiter = { predicate, resolve, reject, timeout: null };
    waiter.timeout = setTimeout(() => {
      const index = waiters.indexOf(waiter);
      if (index >= 0) waiters.splice(index, 1);
      reject(new Error('Timed out waiting for pinned-engine probe response.'));
    }, 20_000);
    waiters.push(waiter);
  });

  engine.postMessage('uci');
  const variantOption = await waitFor((line) => line.startsWith('option name UCI_Variant '));
  await waitFor((line) => line === 'uciok');
  if (!variantOption.includes('var 3check')) throw new Error('Pinned engine did not advertise the built-in 3check variant.');
  console.log(`UCI variant option: ${variantOption}`);
  engine.postMessage('setoption name UCI_Variant value 3check');
  engine.postMessage('isready');
  await waitFor((line) => line === 'readyok');

  const cases = [
    { id: 'n=1 white check', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 1+1 0 1 moves e1e7', expectedChecks: '0+1', terminal: true },
    { id: 'n=2 white check', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 2+1 0 1 moves e1e7', expectedChecks: '1+1', terminal: false },
    { id: 'n=4 white check', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 4+1 0 1 moves e1e7', expectedChecks: '3+1', terminal: false },
    { id: 'Black ordinary check', fen: 'k3r3/8/8/8/8/8/8/4K3 b - - 3+2 0 1 moves e8e2', expectedChecks: '3+1', terminal: false },
    { id: 'Black check counter', fen: 'k3r3/8/8/8/8/8/8/4K3 b - - 3+1 0 1 moves e8e2', expectedChecks: '3+0', terminal: true },
  ];
  const results = [];
  for (const probe of cases) {
    engine.postMessage(`position fen ${probe.fen}`);
    engine.postMessage('d');
    const fenLine = await waitFor((line) => line.startsWith('Fen:'));
    const counter = fenLine.match(/ ([0-9]+\+[0-9]+) [0-9]+ [0-9]+$/)?.[1];
    if (counter !== probe.expectedChecks) throw new Error(`${probe.id}: expected counter ${probe.expectedChecks}, got ${counter ?? 'missing'} (${fenLine}).`);
    engine.postMessage('go depth 1');
    const bestMove = await waitFor((line) => line.startsWith('bestmove '));
    const noMove = bestMove === 'bestmove (none)' || bestMove === 'bestmove 0000';
    if (noMove !== probe.terminal) throw new Error(`${probe.id}: unexpected terminal result ${bestMove}.`);
    results.push({ id: probe.id, fen: fenLine, bestMove });
  }
  for (const result of results) console.log(`${result.id}: ${result.fen} · ${result.bestMove}`);
  console.log('Result: pinned 3check decrements and adjudicates both colors; it is not the required White-only check counter.');
} finally {
  engine?.postMessage('quit');
  engine?.terminate?.();
  await rm(probeDir, { recursive: true, force: true });
}
