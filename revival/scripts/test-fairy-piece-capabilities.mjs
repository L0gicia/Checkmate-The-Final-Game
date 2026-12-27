import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const archivePath = path.resolve(scriptDir, '../public/engine/FAIRY-STOCKFISH-SOURCE-1.1.12.tar.gz');
const archiveSha256 = '6fd0f6cbe78b3a245507c51b0fe99bb44a4ac354ea63ce2d9ae8855629cbee4d';
const archiveHash = createHash('sha256').update(readFileSync(archivePath)).digest('hex');
if (archiveHash !== archiveSha256) throw new Error(`Pinned source archive hash mismatch: ${archiveHash}.`);

const pieces = [
  { id: 'crusader', name: 'Crusader', symbol: 'C', betza: 'fBbR', yes: ['d4e5', 'd4h8', 'd4d3', 'd4d1'], no: ['d4e3', 'd4e4', 'd4d5', 'd4c3'], capture: 'e5', block: { own: 'f6', absent: 'd4g7' } },
  { id: 'viking', name: 'Viking', symbol: 'V', betza: 'R2B1', yes: ['d4d6', 'd4d2', 'd4e5'], no: ['d4d7', 'd4f6'], capture: 'e5', block: { own: 'd5', absent: 'd4d6' } },
  { id: 'royal_guard', name: 'Royal Guard', symbol: 'G', betza: 'cQmK', yes: ['d4e4', 'd4d5'], no: ['d4d6', 'd4a4'], capture: 'd7', block: { own: 'd5', target: 'd7', absent: 'd4d7' } },
  { id: 'cannon', name: 'Cannon', symbol: 'O', betza: 'mRcpR', yes: ['d4d6', 'd4a4'], no: ['d4e5'], capture: 'd7', screen: 'd5', block: { own: 'd5', target: 'd7', absent: 'd4d7' } },
  { id: 'musketeer', name: 'Musketeer', symbol: 'M', betza: 'sRB1', yes: ['d4a4', 'd4h4', 'd4e5'], no: ['d4d5', 'd4e6', 'd4f6'], capture: 'a4', block: { own: 'f4', absent: 'd4g4' } },
  { id: 'unicorn', name: 'Unicorn', symbol: 'U', betza: 'RN', yes: ['d4d8', 'd4f5', 'd4h4'], no: ['d4e5'], capture: 'f5', block: { own: 'd6', absent: 'd4d7' } },
  { id: 'archbishop', name: 'Archbishop', symbol: 'A', betza: 'BN', yes: ['d4h8', 'd4f5'], no: ['d4a4'], capture: 'f5', block: { own: 'f6', absent: 'd4g7' } },
  { id: 'cardinal', name: 'Cardinal', symbol: 'D', betza: 'BK', yes: ['d4h8', 'd4e4', 'd4e5'], no: ['d4f4', 'd4f5'], capture: 'e4', block: { own: 'f6', absent: 'd4g7' } },
  { id: 'mounted_king', name: 'Mounted King', symbol: 'X', betza: 'NK', yes: ['d4f5', 'd4e4', 'd4e5'], no: ['d4h4', 'd4f6'], capture: 'f5', block: { own: 'e4', present: 'd4f5' } },
  { id: 'pegasus', name: 'Pegasus Rider', symbol: 'S', betza: 'N2', yes: ['d4h6', 'd4h2', 'd4f5'], no: ['d4h5', 'd4g6'], capture: 'h6', block: { own: 'f5', absent: 'd4h6' } },
  { id: 'war_wagon', name: 'War Wagon', symbol: 'W', betza: 'RK', yes: ['d4d8', 'd4e5', 'd4e4'], no: ['d4f6'], capture: 'e5', block: { own: 'd6', absent: 'd4d8' } },
  { id: 'templar', name: 'Templar', symbol: 'T', betza: 'BvR', yes: ['d4h8', 'd4d8', 'd4e5'], no: ['d4a4'], capture: 'd8', block: { own: 'd6', absent: 'd4d7' } },
  { id: 'beserker', name: 'Beserker', symbol: 'E', betza: 'R3NK', yes: ['d4d7', 'd4f5', 'd4e4'], no: ['d4d8', 'd4f6'], capture: 'f5', block: { own: 'd5', absent: 'd4d7' } },
  { id: 'dragon', name: 'Dragon', symbol: 'Y', betza: 'BR3', yes: ['d4h8', 'd4d7', 'd4e5'], no: ['d4d8'], capture: 'd7', block: { own: 'f6', absent: 'd4g7' } },
];

function squareIndex(square) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  if (file < 0 || file > 7 || rank < 1 || rank > 8) throw new Error(`Invalid test square ${square}.`);
  return [8 - rank, file];
}

function fenFor(piece, { symbol = piece.symbol, from = 'd4', side = 'w', whiteKing = 'h1', blackKing = 'a8', extra = [] } = {}) {
  const board = Array.from({ length: 8 }, () => Array(8).fill(''));
  const put = (square, char) => {
    const [rank, file] = squareIndex(square);
    if (board[rank][file]) throw new Error(`Fixture collision at ${square}.`);
    board[rank][file] = char;
  };
  put(whiteKing, 'K');
  put(blackKing, 'k');
  put(from, symbol);
  for (const item of extra) put(item.square, item.symbol);
  const ranks = board.map((row) => {
    let empty = 0, text = '';
    for (const char of row) {
      if (!char) empty++;
      else { if (empty) text += empty; empty = 0; text += char; }
    }
    if (empty) text += empty;
    return text;
  });
  return `${ranks.join('/')} ${side} - - 0 1`;
}

const variantConfig = pieces.map((piece) => `[cap-${piece.id}:chess]\ncustomPiece1 = ${piece.symbol}:${piece.betza}\n`).join('\n');
const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'fairy-piece-capabilities-'));
const sourceDir = path.join(tempRoot, 'source', 'src');
const binaryPath = path.join(sourceDir, 'stockfish');
const configPath = path.join(tempRoot, 'movement-variants.ini');
writeFileSync(configPath, variantConfig);

const runSync = (command, args, cwd) => {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${command} exited with ${result.status ?? result.error}.`);
};

let child;
try {
  mkdirSync(path.join(tempRoot, 'source'), { recursive: true });
  runSync('tar', ['-xzf', archivePath, '--strip-components=1', '-C', path.join(tempRoot, 'source')], tempRoot);
  runSync('make', ['-C', sourceDir, 'build', 'ARCH=x86-64', 'nnue=no'], tempRoot);
  child = spawn(binaryPath, [], {
    cwd: sourceDir,
    env: { ...process.env, FAIRY_STOCKFISH_VARIANT_PATH: configPath },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const pendingLines = [];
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
    } else pendingLines.push(line);
  });
  const waitFor = (predicate) => new Promise((resolve, reject) => {
    const index = pendingLines.findIndex(predicate);
    if (index >= 0) { resolve(pendingLines.splice(index, 1)[0]); return; }
    const waiter = { predicate, resolve, reject, timeout: null };
    waiter.timeout = setTimeout(() => {
      const waiterIndex = waiters.indexOf(waiter);
      if (waiterIndex >= 0) waiters.splice(waiterIndex, 1);
      reject(new Error(`Timed out waiting for Fairy-Stockfish output${stderr ? `; stderr: ${stderr}` : ''}.`));
    }, 15_000);
    waiters.push(waiter);
  });
  const send = (command) => child.stdin.write(`${command}\n`);
  const setVariant = async (id, variantName = `cap-${id}`) => {
    pendingLines.length = 0;
    send(`setoption name UCI_Variant value ${variantName}`);
    send('isready');
    await waitFor((line) => line === 'readyok');
    const configured = pendingLines.some((line) => line.includes(`variant ${variantName} `));
    pendingLines.length = 0;
    if (!configured) throw new Error(`Variant ${variantName} was not accepted.`);
  };
  const perft = async (fen) => {
    pendingLines.length = 0;
    send(`position fen ${fen}`);
    send('go perft 1');
    const done = await waitFor((line) => line.startsWith('Nodes searched:'));
    const output = [...pendingLines.splice(0), done];
    if (output.some((line) => /Invalid FEN|Invalid position/i.test(line)))
      throw new Error(`Engine rejected test FEN: ${output.join(' | ')}`);
    return new Set(output.map((line) => line.match(/^([a-h][1-8][a-h][1-8][nbrq]?):\s/)?.[1]).filter(Boolean));
  };
  const assertMoves = async (label, fen, present = [], absent = []) => {
    const legal = await perft(fen);
    const missing = present.filter((move) => !legal.has(move));
    const unexpected = absent.filter((move) => legal.has(move));
    if (missing.length || unexpected.length)
      throw new Error(`${label}: expected present ${present.join(', ')}, absent ${absent.join(', ')}; got ${[...legal].join(' ')}.`);
    return legal.size;
  };

  send('uci');
  const options = await waitFor((line) => line.startsWith('option name UCI_Variant '));
  await waitFor((line) => line === 'uciok');
  for (const piece of pieces) {
    if (!options.includes(`var cap-${piece.id}`)) throw new Error(`Variant cap-${piece.id} did not load from the exact historical Betza string ${piece.betza}.`);
    await setVariant(piece.id);
    const baseCount = await assertMoves(`${piece.name} ${piece.betza} quiet geometry`, fenFor(piece), piece.yes, piece.no);
    if (piece.id === 'cannon') {
      await assertMoves('Cannon capture without screen', fenFor(piece, { extra: [{ square: 'd7', symbol: 'p' }] }), [], ['d4d7']);
      await assertMoves('Cannon capture after one screen', fenFor(piece, { extra: [{ square: 'd5', symbol: 'P' }, { square: 'd7', symbol: 'p' }] }), ['d4d7']);
      await assertMoves('Cannon capture blocked by second screen', fenFor(piece, { extra: [{ square: 'd5', symbol: 'P' }, { square: 'd6', symbol: 'P' }, { square: 'd7', symbol: 'p' }] }), [], ['d4d7']);
    } else {
      await assertMoves(`${piece.name} ${piece.betza} capture`, fenFor(piece, { extra: [{ square: piece.capture, symbol: 'p' }] }), [`d4${piece.capture}`]);
      if (piece.block) {
        const extra = [{ square: piece.block.own, symbol: 'P' }];
        if (piece.block.target) extra.push({ square: piece.block.target, symbol: 'p' });
        const present = piece.block.present ? [piece.block.present] : [];
        const absent = piece.block.absent ? [piece.block.absent] : [];
        await assertMoves(`${piece.name} blocker or leap control`, fenFor(piece, { extra }), present, absent);
      }
    }
    console.log(`${piece.name} (${piece.betza}): passed legal perft checks (${baseCount} base moves).`);
  }

  const blackCrusader = pieces[0];
  await setVariant(blackCrusader.id);
  await assertMoves('Crusader mirrors directional modifiers for Black', fenFor(blackCrusader, {
    symbol: 'c', from: 'd5', side: 'b', whiteKing: 'a1', blackKing: 'h8',
  }), ['d5e4', 'd5d6'], ['d5e6', 'd5d4', 'd5e5']);

  await setVariant('chess', 'chess');
  await assertMoves('Orthodox royal king cannot enter rook check', '4r3/8/8/8/8/8/8/4K2k w - - 0 1', [], ['e1e2']);
  console.log(`All 14 exact historical Betza declarations passed positive and negative legal-move probes against source archive ${archiveSha256}.`);
} finally {
  if (child && child.exitCode === null) {
    child.stdin.write('quit\n');
    child.stdin.end();
    await new Promise((resolve) => child.once('exit', resolve));
  }
  rmSync(tempRoot, { recursive: true, force: true });
}
