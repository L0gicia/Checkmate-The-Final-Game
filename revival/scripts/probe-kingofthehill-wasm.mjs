import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const nodeRequire = createRequire(import.meta.url);
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const artifactDir = path.resolve(scriptDir, '../public/engine/fairy-stockfish-1.1.12');
const probeDir = await mkdtemp(path.join(tmpdir(), 'checkmate-koth-'));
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
      reject(new Error('Timed out waiting for pinned-engine KOTH probe response.'));
    }, 20_000);
    waiters.push(waiter);
  });
  const setVariant = async (variant) => {
    lines.length = 0;
    engine.postMessage(`setoption name UCI_Variant value ${variant}`);
    engine.postMessage('isready');
    await waitFor((line) => line === 'readyok');
  };
  const legalMoves = async (fen) => {
    lines.length = 0;
    engine.postMessage(`position fen ${fen}`);
    engine.postMessage('go perft 1');
    const done = await waitFor((line) => line.startsWith('Nodes searched:'));
    return [...lines.splice(0), done]
      .map((line) => line.match(/^([a-h][1-8][a-h][1-8][nbrq]?):\s/)?.[1])
      .filter(Boolean);
  };
  const search = async (fen) => {
    lines.length = 0;
    engine.postMessage(`position fen ${fen}`);
    engine.postMessage('go depth 1');
    const bestMove = await waitFor((line) => line.startsWith('bestmove '));
    return [...lines.splice(0), bestMove];
  };
  const assertHasMoves = async (label, fen, expected) => {
    const moves = await legalMoves(fen);
    const missing = expected.filter((move) => !moves.includes(move));
    if (missing.length) throw new Error(`${label}: missing ${missing.join(', ')}; got ${moves.join(' ')}.`);
    console.log(`${label}: ${moves.join(' ')}`);
  };
  const assertTerminalScore = async (label, fen, scorePattern) => {
    const output = await search(fen);
    if (!output.some((line) => scorePattern.test(line)) || !output.some((line) => line === 'bestmove (none)')) {
      throw new Error(`${label}: unexpected terminal output: ${output.join(' | ')}.`);
    }
    console.log(`${label}: ${output.filter((line) => line.startsWith('info depth') || line.startsWith('bestmove')).join(' · ')}`);
  };

  engine.postMessage('uci');
  const variantOption = await waitFor((line) => line.startsWith('option name UCI_Variant '));
  await waitFor((line) => line === 'uciok');
  if (!variantOption.includes('var kingofthehill') || !variantOption.includes('var chess')) {
    throw new Error('Pinned engine does not advertise both built-in chess and kingofthehill variants.');
  }
  console.log('Pinned UCI_Variant advertises chess and kingofthehill.');

  const centerEntry = '8/8/8/8/8/4K3/8/7k w - - 0 1';
  const whiteAlreadyInHill = '8/8/8/3K4/8/8/8/7k b - - 0 1';
  const blackAlreadyInHill = '8/8/8/3k4/8/8/8/7K w - - 0 1';
  const checkmate = '7k/6Q1/5K2/8/8/8/8/8 b - - 0 1';
  const stalemate = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1';

  await setVariant('kingofthehill');
  await assertHasMoves('KOTH permits a legal king move into center', centerEntry, ['e3d4', 'e3e4']);
  await assertTerminalScore('KOTH ends when White king is already in center', whiteAlreadyInHill, /score mate 0/);
  await assertTerminalScore('KOTH ends when Black king is already in center', blackAlreadyInHill, /score mate 0/);
  await assertTerminalScore('KOTH retains ordinary checkmate adjudication', checkmate, /score mate 0/);
  await assertTerminalScore('KOTH retains ordinary stalemate draw', stalemate, /score cp 0/);

  await setVariant('chess');
  await assertHasMoves('Reset to orthodox chess restores moves from same central-king position', whiteAlreadyInHill, ['h1g1', 'h1g2']);
  await assertTerminalScore('Orthodox chess still recognizes checkmate', checkmate, /score mate 0/);
  await assertTerminalScore('Orthodox chess still recognizes stalemate', stalemate, /score cp 0/);
  console.log('Result: pinned WASM KOTH and orthodox reset passed the built-in variant contract probe; no game caller or gameplay rule was changed.');
} finally {
  engine?.postMessage('quit');
  engine?.terminate?.();
  await rm(probeDir, { recursive: true, force: true });
}
