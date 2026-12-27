import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const sourceDir = process.env.FAIRY_STOCKFISH_SOURCE_DIR
  ? path.resolve(process.env.FAIRY_STOCKFISH_SOURCE_DIR)
  : path.resolve(scriptDir, '../../Fairy-Stockfish-master/src');
const build = spawnSync('make', ['-C', sourceDir, 'build', 'ARCH=x86-64', 'nnue=no'], { stdio: 'inherit' });
if (build.status !== 0) throw new Error(`Native Fairy-Stockfish build failed with status ${build.status ?? build.error}.`);

const engineEnv = { ...process.env };
if (process.env.FAIRY_STOCKFISH_BUILTIN_VARIANT === '1')
  delete engineEnv.FAIRY_STOCKFISH_VARIANT_PATH;
else
  engineEnv.FAIRY_STOCKFISH_VARIANT_PATH = 'variants.ini';
const child = spawn(path.join(sourceDir, 'stockfish'), [], {
  cwd: sourceDir,
  env: engineEnv,
  stdio: ['pipe', 'pipe', 'pipe'],
});
const lines = [];
const waiters = [];
let stderr = '';
child.stderr.setEncoding('utf8');
child.stderr.on('data', (chunk) => { stderr += chunk; });
createInterface({ input: child.stdout }).on('line', (line) => {
  const index = waiters.findIndex((waiter) => waiter.predicate(line));
  if (index >= 0) {
    const [waiter] = waiters.splice(index, 1);
    clearTimeout(waiter.timeout);
    waiter.resolve(line);
  } else lines.push(line);
});

const waitFor = (predicate) => new Promise((resolve, reject) => {
  const index = lines.findIndex(predicate);
  if (index >= 0) { resolve(lines.splice(index, 1)[0]); return; }
  const waiter = { predicate, resolve, reject, timeout: null };
  waiter.timeout = setTimeout(() => {
    const waiterIndex = waiters.indexOf(waiter);
    if (waiterIndex >= 0) waiters.splice(waiterIndex, 1);
    reject(new Error(`Timed out waiting for native engine output${stderr ? `; stderr: ${stderr}` : ''}.`));
  }, 20_000);
  waiters.push(waiter);
});
const send = (command) => child.stdin.write(`${command}\n`);
const setVariant = async (name) => {
  send(`setoption name UCI_Variant value ${name}`);
  send('isready');
  await waitFor((line) => line === 'readyok');
};
const runPosition = async ({ id, fen, expectedCounter, terminal, checked, drawScoreCp, searchMoves }) => {
  send(`position fen ${fen}`);
  send('d');
  const fenLine = await waitFor((line) => line.startsWith('Fen:'));
  const checkersLine = await waitFor((line) => line.startsWith('Checkers:'));
  if (expectedCounter) {
    const actualCounter = fenLine.match(/ ([0-9]+\+[0-9]+) [0-9]+ [0-9]+$/)?.[1];
    if (actualCounter !== expectedCounter) throw new Error(`${id}: expected FEN counter ${expectedCounter}, got ${actualCounter ?? 'none'} (${fenLine}).`);
  }
  if (checked !== undefined && (checkersLine.trim() !== 'Checkers:') !== checked)
    throw new Error(`${id}: expected checked=${checked}, got ${checkersLine}.`);
  // Remove diagnostics retained from prior searches so a draw assertion only
  // matches the search for this exact position.
  for (let index = lines.length - 1; index >= 0; index -= 1)
    if (lines[index].startsWith('info ')) lines.splice(index, 1);
  send(`go depth 1${searchMoves ? ` searchmoves ${searchMoves}` : ''}`);
  if (drawScoreCp !== undefined) {
    const info = await waitFor((line) => line.startsWith('info depth ') && line.includes(' score cp '));
    const score = Number(info.match(/ score cp (-?\d+)/)?.[1]);
    if (score !== drawScoreCp) throw new Error(`${id}: expected draw score ${drawScoreCp}, got ${info}.`);
  }
  const bestMove = await waitFor((line) => line.startsWith('bestmove '));
  const ended = bestMove === 'bestmove (none)' || bestMove === 'bestmove 0000';
  if (ended !== terminal) throw new Error(`${id}: expected terminal=${terminal}, got ${bestMove}.`);
  console.log(`${id}: ${fenLine.trim()} · ${bestMove}`);
};

try {
  send('uci');
  const option = await waitFor((line) => line.startsWith('option name UCI_Variant '));
  if (!option.includes('var whitecheck')) throw new Error('Loaded source variant file did not advertise whitecheck.');
  await waitFor((line) => line === 'uciok');
  await setVariant('whitecheck');
  await runPosition({ id: 'whitecheck n=1 final White check', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 1+0 0 1 moves e1e7', expectedCounter: '0+0', terminal: true, checked: true });
  await runPosition({ id: 'whitecheck n=2 first White check', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 2+0 0 1 moves e1e7', expectedCounter: '1+0', terminal: false, checked: true });
  await runPosition({ id: 'whitecheck n=2 final White check', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 2+0 0 1 moves e1e7 e8d8 e7d7', expectedCounter: '0+0', terminal: true, checked: true });
  await runPosition({ id: 'whitecheck n=4 first White check', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 4+0 0 1 moves e1e7', expectedCounter: '3+0', terminal: false, checked: true });
  await runPosition({ id: 'whitecheck n=4 final White check', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 4+0 0 1 moves e1e7 e8d8 e7d7 d8c8 d7c7 c8d8 c7d7', expectedCounter: '0+0', terminal: true, checked: true });
  await runPosition({ id: 'whitecheck canonicalizes uncounted Black FEN counter', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 2+7 0 1', expectedCounter: '2+0', terminal: false, checked: false });
  await runPosition({ id: 'successive Black checks remain orthodox', fen: 'k3r3/8/8/8/8/8/8/4K3 b - - 4+0 0 1 moves e8e2 e1d1 e2d2', expectedCounter: '4+0', terminal: false, checked: true });
  await runPosition({ id: 'ordinary Black checkmate still ends the game', fen: '7k/6Q1/5K2/8/8/8/8/8 b - - 4+0 0 1', expectedCounter: '4+0', terminal: true, checked: true });
  await runPosition({ id: 'Black still wins by ordinary checkmate', fen: '8/8/8/8/8/5k2/6q1/7K w - - 4+0 0 1', expectedCounter: '4+0', terminal: true, checked: true });
  await runPosition({ id: 'ordinary stalemate remains a draw', fen: '7k/8/5KQ1/8/8/8/8/8 b - - 4+0 0 1', expectedCounter: '4+0', terminal: true, checked: false });
  await runPosition({ id: 'threefold repetition remains a draw', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 4+0 0 1 moves g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8', expectedCounter: '4+0', terminal: false, drawScoreCp: 0, searchMoves: 'g1f3' });
  await runPosition({ id: 'fifty-move rule remains a draw', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 4+0 100 51', expectedCounter: '4+0', terminal: false, drawScoreCp: 0, searchMoves: 'a1a2' });

  await setVariant('3check');
  await runPosition({ id: 'built-in 3check still counts White and Black', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 2+2 0 1 moves e1e7', expectedCounter: '1+2', terminal: false, checked: true });
  await runPosition({ id: 'built-in 3check still awards Black check-count win', fen: 'k3r3/8/8/8/8/8/8/4K3 b - - 3+1 0 1 moves e8e2', expectedCounter: '3+0', terminal: true, checked: true });

  await setVariant('chess');
  await runPosition({ id: 'orthodox chess keeps ordinary checking and no counter field', fen: '4k3/8/8/8/8/8/8/K3R3 w - - 0 1 moves e1e7', terminal: false, checked: true });
  console.log('Native asymmetric-check contract passed; browser runtime remains unchanged.');
} finally {
  send('quit');
  child.stdin.end();
  await new Promise((resolve) => child.once('exit', resolve));
}
