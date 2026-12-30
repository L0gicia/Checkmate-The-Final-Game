import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const archivePath = path.resolve(scriptDir, '../public/engine/FAIRY-STOCKFISH-SOURCE-1.1.12.tar.gz');
const archiveSha256 = '6fd0f6cbe78b3a245507c51b0fe99bb44a4ac354ea63ce2d9ae8855629cbee4d';
const actualSha256 = createHash('sha256').update(readFileSync(archivePath)).digest('hex');
if (actualSha256 !== archiveSha256)
  throw new Error(`Pinned Fairy-Stockfish source archive hash mismatch: ${actualSha256}.`);

const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'high-ground-native-'));
const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.status !== 0)
    throw new Error(`${command} failed (${result.status ?? result.error}): ${result.stderr || result.stdout}`);
  return result.stdout;
};

try {
  run('tar', ['-xzf', archivePath, '--strip-components=1', '-C', tempRoot]);
  const sourceDir = path.join(tempRoot, 'src');
  const variantsPath = path.join(tempRoot, 'high-ground.ini');
  writeFileSync(variantsPath, [
    '[checkmate-high-ground:chess]',
    'flagPieceWhite = *',
    'flagRegionWhite =',
    'flagPieceBlack = k',
    'flagRegionBlack = d4 e4 d5 e5',
    '',
  ].join('\n'));
  run('make', ['-C', sourceDir, 'build', 'ARCH=x86-64', 'nnue=no'], { stdio: 'ignore' });

  const child = spawn(path.join(sourceDir, 'stockfish'), [], {
    cwd: sourceDir,
    env: { ...process.env, FAIRY_STOCKFISH_VARIANT_PATH: variantsPath },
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
  const setVariant = async () => {
    send('setoption name UCI_Variant value checkmate-high-ground');
    send('isready');
    await waitFor((line) => line === 'readyok');
  };
  const runPosition = async ({ id, fen, terminal, mate }) => {
    send(`position fen ${fen}`);
    send('go depth 1');
    let mateScore = false;
    let bestMove;
    while (!bestMove) {
      const line = await waitFor((item) => item.startsWith('info depth ') || item.startsWith('bestmove '));
      if (line.startsWith('info depth ') && line.includes(' score mate ')) mateScore = true;
      if (line.startsWith('bestmove ')) bestMove = line;
    }
    const ended = bestMove === 'bestmove (none)' || bestMove === 'bestmove 0000';
    if (ended !== terminal) throw new Error(`${id}: expected terminal=${terminal}, got ${bestMove}.`);
    if (mate !== undefined && mateScore !== mate)
      throw new Error(`${id}: expected mateScore=${mate}, got ${bestMove}.`);
    console.log(`${id}: ${bestMove}${mateScore ? ' (mate)' : ''}`);
  };
  const runPerft = async ({ id, fen, expectedMove }) => {
    send(`position fen ${fen}`);
    send('go perft 1');
    const output = [];
    while (true) {
      const line = await waitFor((item) => item.startsWith('Nodes searched:'));
      output.push(line);
      break;
    }
    const moveLine = lines.find((line) => line.startsWith(`${expectedMove}:`));
    if (!moveLine) throw new Error(`${id}: expected legal move ${expectedMove}; got ${lines.join(' | ')}.`);
    console.log(`${id}: ${moveLine}`);
  };

  try {
    send('uci');
    const option = await waitFor((line) => line.startsWith('option name UCI_Variant '));
    if (!option.includes('var checkmate-high-ground'))
      throw new Error('The temporary asymmetric variant was not registered.');
    await waitFor((line) => line === 'uciok');
    await setVariant();

    await runPosition({ id: 'White King already in center is nonterminal', fen: '8/8/8/8/3K4/8/8/7k b - - 0 1', terminal: false });
    await runPosition({ id: 'Black King already in center loses for White', fen: '8/8/8/3k4/8/8/8/7K w - - 0 1', terminal: true });

    const whiteEntry = '8/8/8/8/8/4K3/8/7k w - - 0 1';
    await runPerft({ id: 'White can legally enter center', fen: whiteEntry, expectedMove: 'e3d4' });
    await runPosition({ id: 'White center entry does not end game', fen: `${whiteEntry} moves e3d4`, terminal: false });

    const blackEntry = '8/8/8/8/8/4k3/8/7K b - - 0 1';
    await runPerft({ id: 'Black can legally enter center', fen: blackEntry, expectedMove: 'e3d4' });
    await runPosition({ id: 'Black center entry ends game against White', fen: `${blackEntry} moves e3d4`, terminal: true });

    await runPosition({ id: 'ordinary checkmate remains terminal', fen: '7k/6Q1/5K2/8/8/8/8/8 b - - 0 1', terminal: true, mate: true });
    await runPosition({ id: 'ordinary stalemate remains a non-mate draw', fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', terminal: true, mate: false });
    send('setoption name UCI_Variant value chess');
    send('isready');
    await waitFor((line) => line === 'readyok');
    await runPosition({ id: 'orthodox variant remains playable', fen: '8/8/8/8/3K4/8/8/7k b - - 0 1', terminal: false });
    console.log(`High Ground native asymmetric contract passed on source archive ${actualSha256}. No browser runtime was changed.`);
  } finally {
    send('quit');
    child.stdin.end();
    await new Promise((resolve) => child.once('exit', resolve));
  }
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
