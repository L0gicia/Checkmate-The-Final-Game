import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'dist', 'engine');
const CHILD = path.join(ROOT, 'scripts', 'benchmark-stockfish-child.cjs');
const OPENINGS = [
  { id: 'open-e4-e5-nf3-nc6', san: ['e4', 'e5', 'Nf3', 'Nc6'] },
  { id: 'open-d4-d5-c4-e6', san: ['d4', 'd5', 'c4', 'e6'] },
];
const PAIRS = [
  { id: 'gentle-vs-old-skill-zero', candidate: { mode: 'seeded-alternatives', targetElo: 1320, candidateCount: 3, alternativeProbability: 0.5, moveTimeMs: 200 }, reference: { mode: 'skill', skillLevel: 0, moveTimeMs: 200 } },
  { id: 'middle-vs-native-floor', candidate: { mode: 'native-elo', targetElo: 1500, moveTimeMs: 350 }, reference: { mode: 'native-elo', targetElo: 1320, moveTimeMs: 350 } },
  { id: 'late-vs-middle', candidate: { mode: 'native-elo', targetElo: 1900, moveTimeMs: 450 }, reference: { mode: 'native-elo', targetElo: 1500, moveTimeMs: 450 } },
];
const MAX_PLIES = 80;
const ENGINE_JS = path.join(DIR, 'stockfish-19-lite-single.js');
const ENGINE_WASM = path.join(DIR, 'stockfish-19-lite-single.wasm');
const SOURCE = path.join(DIR, 'stockfish-js-v19.0.2-source.tar.gz');
if (![ENGINE_JS, ENGINE_WASM, SOURCE].every((file) => fs.existsSync(file))) throw new Error('Run npm run build before the Stage 6B policy benchmark.');

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'checkmate-stage6b-'));
  let engines = [];
  try {
    execFileSync('tar', ['-xzf', SOURCE, '-C', temp, 'stockfish.js-19.0.2/index.js', 'stockfish.js-19.0.2/scripts/findEngine.js', 'stockfish.js-19.0.2/package.json']);
    const pkg = path.join(temp, 'stockfish.js-19.0.2');
    const bin = path.join(pkg, 'bin');
    fs.mkdirSync(bin, { recursive: true });
    fs.copyFileSync(ENGINE_JS, path.join(bin, 'stockfish-19-lite-single.js'));
    fs.copyFileSync(ENGINE_WASM, path.join(bin, 'stockfish-19-lite-single.wasm'));
    fs.copyFileSync(ENGINE_WASM, path.join(bin, 'stockfish.wasm'));

    const startedAt = new Date().toISOString();
    const wallStart = performance.now();
    const results = [];
    for (const pair of PAIRS) {
      const candidateEngine = new BenchmarkEngine(pkg, path.join(bin, 'stockfish-19-lite-single.js'));
      const referenceEngine = new BenchmarkEngine(pkg, path.join(bin, 'stockfish-19-lite-single.js'));
      engines.push(candidateEngine, referenceEngine);
      const handshakes = await Promise.all([candidateEngine.initialize(), referenceEngine.initialize()]);
      if (handshakes.some((line) => !line.includes('option name UCI_Elo type spin default 1320 min 1320 max 3190'))) throw new Error('Unexpected native UCI_Elo option; review the engine before benchmarking.');
      const games = [];
      for (const opening of OPENINGS) for (const color of ['white', 'black']) games.push(await play(candidateEngine, referenceEngine, pair, opening, color));
      const completed = games.filter((game) => !game.truncated);
      const points = completed.reduce((sum, game) => sum + game.score, 0);
      const record = { id: pair.id, candidate: pair.candidate, reference: pair.reference, games, completedGames: completed.length, wins: completed.filter((game) => game.score === 1).length, draws: completed.filter((game) => game.score === 0.5).length, losses: completed.filter((game) => game.score === 0).length, score: completed.length ? points : null, scorePercentCompleted: completed.length ? points / completed.length * 100 : null, truncatedGames: games.filter((game) => game.truncated).length };
      results.push(record);
      console.log(`${pair.id}: ${record.wins}W-${record.draws}D-${record.losses}L (${record.scorePercentCompleted ?? 'n/a'}% of completed), truncated ${record.truncatedGames}/4, gentle alternatives ${games.reduce((n, g) => n + g.alternativesChosen, 0)}/${games.reduce((n, g) => n + g.candidateMoves, 0)}`);
      candidateEngine.stop(); referenceEngine.stop();
    }
    const report = {
      schemaVersion: 1,
      startedAt,
      elapsedSeconds: Math.round((performance.now() - wallStart) / 1000),
      engine: 'Stockfish 19 Lite single-threaded WASM, exact bundled pair in independent processes',
      machine: { platform: process.platform, release: os.release(), architecture: os.arch(), logicalCores: os.cpus().length, cpuModel: os.cpus()[0]?.model ?? 'unreported', node: process.version },
      control: 'Paired colors, fixed two-opening suite, exact production candidate move time per comparator; 80-ply caps are excluded from completed-game scores. Four games per pair; Skill Level randomness is not seeded.',
      policy: 'For gentle moves, search native UCI_Elo 1320 with MultiPV 3 at 200 ms. A deterministic per-run opponent stream chooses rank 2 or 3 on 50% of committed engine replies when at least two ranked candidates are returned; otherwise it uses rank 1. This is experimental and not a human Elo.',
      results,
      limitations: ['Four games per pair are diagnostic only and provide no rating interval.', 'A capped game is not a completed win/draw and is excluded from completed-game score.', 'The native UCI_Elo values are engine settings, not human/FIDE/online ratings.', 'This tests ordinary-chess win outcomes, not score-quota clears or a boss rule.'],
    };
    const output = path.join(ROOT, 'docs', 'opponent-policy-stage-6b.json');
    fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Wrote ${path.relative(ROOT, output)} (${report.elapsedSeconds}s)`);
  } finally {
    for (const engine of engines) engine.stop();
    fs.rmSync(temp, { recursive: true, force: true });
  }

}


class BenchmarkEngine {
  constructor(packageDir, enginePath) {
    this.lines = []; this.waiters = []; this.buffer = ''; this.stopped = false;
    this.child = spawn(process.execPath, [CHILD, packageDir, enginePath], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.child.stdout.setEncoding('utf8');
    this.child.stdout.on('data', (chunk) => {
      this.buffer += chunk;
      for (;;) { const i = this.buffer.indexOf('\n'); if (i < 0) break; this.lines.push(this.buffer.slice(0, i).replace(/\r$/, '')); this.buffer = this.buffer.slice(i + 1); }
      this.flush();
    });
    this.child.stderr.on('data', (chunk) => { this.stderr = `${this.stderr ?? ''}${chunk}`; });
    this.child.on('exit', (code) => { for (const waiter of this.waiters.splice(0)) { clearTimeout(waiter.timeout); waiter.reject(new Error(`Benchmark engine exited (${code}): ${this.stderr ?? ''}`)); } });
  }
  flush() {
    for (let i = 0; i < this.waiters.length;) {
      const waiter = this.waiters[i], index = this.lines.findIndex(waiter.predicate);
      if (index < 0) { i++; continue; }
      const result = this.lines.splice(0, index + 1); this.waiters.splice(i, 1); clearTimeout(waiter.timeout); waiter.resolve(result);
    }
  }
  wait(predicate, ms = 15_000) {
    return new Promise((resolve, reject) => { const waiter = { predicate, resolve, reject, timeout: setTimeout(() => { this.waiters = this.waiters.filter((item) => item !== waiter); reject(new Error('Benchmark UCI command timed out.')); }, ms) }; this.waiters.push(waiter); this.flush(); });
  }
  send(command) { this.child.stdin.write(`${command}\n`); }
  async sendAndWait(command, predicate, ms) { const pending = this.wait(predicate, ms); this.send(command); return pending; }
  async initialize() {
    const lines = await this.sendAndWait('uci', (line) => line === 'uciok');
    for (const [name, fragment] of [['Skill Level', 'min 0 max 20'], ['UCI_LimitStrength', 'type check'], ['UCI_Elo', 'min 1320 max 3190']]) if (!lines.some((line) => line.startsWith(`option name ${name} `) && line.includes(fragment))) throw new Error(`Bundled engine does not advertise expected ${name} controls.`);
    await this.sendAndWait('isready', (line) => line === 'readyok');
    return lines;
  }
  async configure(profile) {
    const native = profile.mode !== 'skill';
    this.send(`setoption name UCI_LimitStrength value ${native ? 'true' : 'false'}`);
    if (profile.mode === 'skill') this.send(`setoption name Skill Level value ${profile.skillLevel}`);
    else this.send(`setoption name UCI_Elo value ${profile.targetElo}`);
    this.send(`setoption name MultiPV value ${profile.mode === 'seeded-alternatives' ? profile.candidateCount : 1}`);
    await this.sendAndWait('isready', (line) => line === 'readyok');
  }
  async search(fen, ms, multiPv) {
    this.send(`position fen ${fen}`);
    const pending = this.wait((line) => line.startsWith('bestmove '), ms + 10_000);
    this.send(`go movetime ${ms}`);
    const lines = await pending;
    const best = lines.find((line) => line.startsWith('bestmove '))?.split(/\s+/)[1];
    const ranked = new Map();
    if (multiPv > 1) for (const line of lines) {
      const match = line.match(/^info depth (\d+).*?\bmultipv (\d+).*?\bpv ([a-h][1-8][a-h][1-8][qrbn]?)(?:\s|$)/);
      if (match) { const rank = Number(match[2]), depth = Number(match[1]), prior = ranked.get(rank); if (!prior || depth >= prior.depth) ranked.set(rank, { depth, move: match[3] }); }
    }
    const candidates = [...new Set([best, ...[...ranked.entries()].sort(([a], [b]) => a - b).map(([, value]) => value.move)].filter(Boolean))].slice(0, multiPv);
    if (!candidates.length) throw new Error(`No legal UCI move from engine: ${lines.slice(-2).join(' / ')}`);
    return { bestMove: candidates[0], candidates };
  }
  stop() { if (!this.stopped) { this.stopped = true; if (!this.child.killed && !this.child.stdin.destroyed && !this.child.stdin.writableEnded) { this.child.stdin.write('quit\n'); this.child.stdin.end(); } } }
}

async function play(candidateEngine, referenceEngine, pair, opening, candidateColor) {
  candidateEngine.send('ucinewgame'); referenceEngine.send('ucinewgame');
  await Promise.all([candidateEngine.sendAndWait('isready', (line) => line === 'readyok'), referenceEngine.sendAndWait('isready', (line) => line === 'readyok')]);
  const chess = new Chess(); for (const san of opening.san) chess.move(san);
  let plies = 0, candidateMoves = 0, alternativesChosen = 0;
  const seed = `stage6b:${pair.id}:${opening.id}:${candidateColor}`;
  while (!chess.isGameOver() && plies < MAX_PLIES) {
    const isCandidate = (chess.turn() === 'w') === (candidateColor === 'white');
    const profile = isCandidate ? pair.candidate : pair.reference;
    const engine = isCandidate ? candidateEngine : referenceEngine;
    await engine.configure(profile);
    const multiPv = profile.mode === 'seeded-alternatives' ? profile.candidateCount : 1;
    const result = await engine.search(chess.fen(), profile.moveTimeMs, multiPv);
    let uci = result.bestMove;
    if (isCandidate && profile.mode === 'seeded-alternatives') {
      const draw = seededValue(seed, candidateMoves);
      if (result.candidates.length > 1 && draw < profile.alternativeProbability) {
        const i = 1 + Math.min(result.candidates.length - 2, Math.floor(draw / profile.alternativeProbability * (result.candidates.length - 1)));
        uci = result.candidates[i]; alternativesChosen++;
      }
      candidateMoves++;
    }
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    plies++;
  }
  const winner = chess.isCheckmate() ? (chess.turn() === 'w' ? 'black' : 'white') : 'draw';
  const score = winner === 'draw' ? 0.5 : ((winner === 'white') === (candidateColor === 'white') ? 1 : 0);
  return { opening: opening.id, candidateColor, result: !chess.isGameOver() ? 'capped' : score === 1 ? 'win' : score === 0 ? 'loss' : 'draw', score: !chess.isGameOver() ? null : score, plies, truncated: !chess.isGameOver(), candidateMoves, alternativesChosen };
}

function seededValue(seed, counter) {
  let value = 2166136261;
  const text = `${seed}:opponent:${counter}`;
  for (let index = 0; index < text.length; index++) { value ^= text.charCodeAt(index); value = Math.imul(value, 16777619); }
  value >>>= 0; if (!value) value = 0x9e3779b9;
  value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
  return (value >>> 0) / 0x100000000;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
