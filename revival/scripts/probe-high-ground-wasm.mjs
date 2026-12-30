import { createHash } from 'node:crypto';
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';

const expected = {
  'stockfish.js': '47d1deae997fad23466c1697dd143146bd72c73f054493e42c6b7785ddf88891',
  'stockfish.wasm': 'ecaee7b0fef2dbe863c7924a3c97edfa2b160ed57fca5f6d754d547e072fbe99',
  'stockfish.worker.js': '067be484ac62f728b0dad28496997e5862f3c61f9091f59bb35d9d1b1ed14573',
};
const artifactDir = process.argv[2];
if (!artifactDir) throw new Error('Pass the generated stockfish artifact directory as the first argument.');
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const resolvedArtifactDir = path.resolve(scriptDir, artifactDir);
for (const [name, sha256] of Object.entries(expected)) {
  const actual = createHash('sha256').update(await readFile(path.join(resolvedArtifactDir, name))).digest('hex');
  if (actual !== sha256) throw new Error(`${name} hash mismatch: expected ${sha256}, got ${actual}.`);
}
console.log('High Ground candidate artifact SHA-256 gate passed.');

const nodeRequire = createRequire(import.meta.url);
const probeDir = await mkdtemp(path.join(tmpdir(), 'checkmate-high-ground-wasm-'));
let engine;
try {
  for (const name of Object.keys(expected))
    await copyFile(path.join(resolvedArtifactDir, name), path.join(probeDir, name));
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
  let stderr = '';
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
      reject(new Error(`Timed out waiting for candidate WASM output${stderr ? `; stderr: ${stderr}` : ''}.`));
    }, 20_000);
    waiters.push(waiter);
  });
  const send = (command) => engine.postMessage(command);
  const setVariant = async (variant) => {
    lines.length = 0;
    send(`setoption name UCI_Variant value ${variant}`);
    send('isready');
    await waitFor((line) => line === 'readyok');
  };
  const legalMoves = async (fen) => {
    lines.length = 0;
    send(`position fen ${fen}`);
    send('go perft 1');
    await waitFor((line) => line.startsWith('Nodes searched:'));
    return lines.splice(0)
      .map((line) => line.match(/^([a-h][1-8][a-h][1-8][nbrq]?):\s/)?.[1])
      .filter(Boolean);
  };
  const search = async (fen) => {
    lines.length = 0;
    send(`position fen ${fen}`);
    send('go depth 1');
    const bestMove = await waitFor((line) => line.startsWith('bestmove '));
    return [...lines.splice(0), bestMove];
  };
  const assertMoves = async (label, fen, expectedMoves) => {
    const moves = await legalMoves(fen);
    const missing = expectedMoves.filter((move) => !moves.includes(move));
    if (missing.length) throw new Error(`${label}: missing ${missing.join(', ')}; got ${moves.join(' ')}.`);
    console.log(`${label}: ${moves.join(' ')}`);
  };
  const assertBestMove = async (label, fen, terminal) => {
    const output = await search(fen);
    const bestMove = output.find((line) => line.startsWith('bestmove '));
    const actualTerminal = bestMove === 'bestmove (none)' || bestMove === 'bestmove 0000';
    if (actualTerminal !== terminal) throw new Error(`${label}: expected terminal=${terminal}; got ${output.join(' | ')}.`);
    console.log(`${label}: ${output.filter((line) => line.startsWith('info depth') || line.startsWith('bestmove')).join(' · ')}`);
  };
  const assertTerminalScore = async (label, fen, pattern) => {
    const output = await search(fen);
    if (!output.some((line) => pattern.test(line)) || !output.some((line) => line === 'bestmove (none)'))
      throw new Error(`${label}: unexpected output ${output.join(' | ')}.`);
    console.log(`${label}: ${output.filter((line) => line.startsWith('info depth') || line.startsWith('bestmove')).join(' · ')}`);
  };

  send('uci');
  const option = await waitFor((line) => line.startsWith('option name UCI_Variant '));
  await waitFor((line) => line === 'uciok');
  if (!option.includes('var checkmate-high-ground') || !option.includes('var chess'))
    throw new Error('Candidate does not advertise the allowlisted High Ground and orthodox variants.');

  await setVariant('checkmate-high-ground');
  await assertBestMove('White King center is nonterminal', '8/8/8/8/3K4/8/8/7k b - - 0 1', false);
  await assertBestMove('Black King center loses for White', '8/8/8/3k4/8/8/8/7K w - - 0 1', true);
  const whiteEntry = '8/8/8/8/8/4K3/8/7k w - - 0 1';
  await assertMoves('White legal center entry', whiteEntry, ['e3d4']);
  await assertBestMove('White center entry remains nonterminal', `${whiteEntry} moves e3d4`, false);
  const blackEntry = '8/8/8/8/8/4k3/8/7K b - - 0 1';
  await assertMoves('Black legal center entry', blackEntry, ['e3d4']);
  await assertBestMove('Black center entry is terminal', `${blackEntry} moves e3d4`, true);
  await assertTerminalScore('High Ground preserves ordinary checkmate', '7k/6Q1/5K2/8/8/8/8/8 b - - 0 1', /score mate 0/);
  await assertTerminalScore('High Ground preserves ordinary stalemate', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', /score cp 0/);

  await setVariant('chess');
  await assertMoves('Switch to orthodox restores moves from White-center position', '8/8/8/8/3K4/8/8/7k b - - 0 1', ['h1g1', 'h1g2']);
  await assertTerminalScore('Orthodox checkmate remains', '7k/6Q1/5K2/8/8/8/8/8 b - - 0 1', /score mate 0/);
  await assertTerminalScore('Orthodox stalemate remains', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', /score cp 0/);
  console.log('High Ground candidate WASM UCI contract passed; app gameplay and transport were not changed.');
} finally {
  engine?.postMessage('quit');
  engine?.terminate?.();
  await rm(probeDir, { recursive: true, force: true });
}
