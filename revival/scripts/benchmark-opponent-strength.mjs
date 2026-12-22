import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Chess } from 'chess.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const ENGINE_DIR = path.join(ROOT, 'dist', 'engine');
const CONFIG_SOURCE = path.join(ROOT, 'src', 'engine', 'anteStrength.ts');
const CHILD_SCRIPT = path.join(ROOT, 'scripts', 'benchmark-stockfish-child.cjs');
const SOURCE_ARCHIVE = path.join(ENGINE_DIR, 'stockfish-js-v19.0.2-source.tar.gz');
const ENGINE_JS = path.join(ENGINE_DIR, 'stockfish-19-lite-single.js');
const ENGINE_WASM = path.join(ENGINE_DIR, 'stockfish-19-lite-single.wasm');
const OPENINGS = [
  { id: 'open-e4-e5-nf3-nc6', san: ['e4', 'e5', 'Nf3', 'Nc6'] },
  { id: 'open-d4-d5-c4-e6', san: ['d4', 'd5', 'c4', 'e6'] },
];
const CANDIDATES = [
  { id: 'opening-lessons', skillLevel: 0, moveTimeMs: 200, referenceElo: 1320 },
  { id: 'rising-rival', skillLevel: 5, moveTimeMs: 400, referenceElo: 1700 },
  { id: 'boss-board', skillLevel: 8, moveTimeMs: 600, referenceElo: 2200 },
];
const MAX_PLIES = 100;

if (!fs.existsSync(ENGINE_JS) || !fs.existsSync(ENGINE_WASM) || !fs.existsSync(SOURCE_ARCHIVE)) {
  throw new Error('Build the project first with npm run build; the bundled Stockfish files and source archive are required.');
}
assertProfilesMatchProduction();

class UciProcess {
  constructor(packageDir, enginePath) {
    this.lines = [];
    this.waiters = [];
    this.buffer = '';
    this.process = spawn(process.execPath, [CHILD_SCRIPT, packageDir, enginePath], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.process.stdout.setEncoding('utf8');
    this.process.stdout.on('data', (chunk) => {
      this.buffer += chunk;
      for (;;) {
        const newline = this.buffer.indexOf('\n');
        if (newline < 0) break;
        this.lines.push(this.buffer.slice(0, newline).replace(/\r$/, ''));
        this.buffer = this.buffer.slice(newline + 1);
      }
      this.flush();
    });
    this.process.stderr.on('data', (chunk) => { this.stderr = `${this.stderr ?? ''}${chunk}`; });
    this.process.on('exit', (code) => {
      for (const waiter of this.waiters.splice(0)) { clearTimeout(waiter.timeout); waiter.reject(new Error(`Benchmark engine exited (${code}): ${this.stderr ?? ''}`)); }
    });
  }
  flush() {
    for (let i = 0; i < this.waiters.length;) {
      const waiter = this.waiters[i];
      const index = this.lines.findIndex(waiter.predicate);
      if (index < 0) { i++; continue; }
      const result = this.lines.splice(0, index + 1);
      this.waiters.splice(i, 1);
      clearTimeout(waiter.timeout);
      waiter.resolve(result);
    }
  }
  waitFor(predicate, timeoutMs = 15_000) {
    return new Promise((resolve, reject) => {
      const waiter = { predicate, resolve, reject, timeout: setTimeout(() => {
        this.waiters = this.waiters.filter((item) => item !== waiter);
        reject(new Error('Stockfish benchmark UCI command timed out.'));
      }, timeoutMs) };
      this.waiters.push(waiter);
      this.flush();
    });
  }
  async sendAndWait(command, predicate, timeoutMs) {
    const pending = this.waitFor(predicate, timeoutMs);
    this.send(command);
    return pending;
  }
  async initialize() {
    const handshake = await this.sendAndWait('uci', (line) => line === 'uciok');
    const skill = handshake.find((line) => line.startsWith('option name Skill Level '));
    const elo = handshake.find((line) => line.startsWith('option name UCI_Elo '));
    const limit = handshake.find((line) => line.startsWith('option name UCI_LimitStrength '));
    if (!skill?.includes('min 0 max 20') || !elo?.includes('min 1320 max 3190') || !limit?.includes('type check')) {
      throw new Error('Bundled Stockfish UCI controls or advertised ranges changed; review before calibrating.');
    }
    await this.sendAndWait('isready', (line) => line === 'readyok');
  }
  async configure(profile) {
    this.send(`setoption name UCI_LimitStrength value ${profile.uciElo ? 'true' : 'false'}`);
    if (profile.uciElo) this.send(`setoption name UCI_Elo value ${profile.uciElo}`);
    else this.send(`setoption name Skill Level value ${profile.skillLevel}`);
    await this.sendAndWait('isready', (line) => line === 'readyok');
  }
  async search(fen, moveTimeMs) {
    this.send(`position fen ${fen}`);
    const pending = this.waitFor((line) => line.startsWith('bestmove '), moveTimeMs + 10_000);
    this.send(`go movetime ${moveTimeMs}`);
    const output = await pending;
    const bestmove = output.find((line) => line.startsWith('bestmove '))?.split(/\s+/)[1];
    if (!bestmove || bestmove === '(none)' || bestmove === '0000') throw new Error(`Unexpected Stockfish result: ${bestmove}`);
    return bestmove;
  }
  send(command) { this.process.stdin.write(`${command}\n`); }
  stop() { if (!this.process.killed) { this.send('quit'); this.process.stdin.end(); } }
}

async function playGame(candidateEngine, referenceEngine, candidate, anchorElo, candidateColor, opening) {
  const candidateProfile = { skillLevel: candidate.skillLevel, moveTimeMs: candidate.moveTimeMs };
  const anchorProfile = { uciElo: anchorElo, moveTimeMs: candidate.moveTimeMs };
  candidateEngine.send('ucinewgame');
  referenceEngine.send('ucinewgame');
  await Promise.all([candidateEngine.sendAndWait('isready', (line) => line === 'readyok'), referenceEngine.sendAndWait('isready', (line) => line === 'readyok')]);
  const chess = new Chess();
  for (const san of opening.san) chess.move(san);
  let plies = 0;
  while (!chess.isGameOver() && plies < MAX_PLIES) {
    const isCandidate = (chess.turn() === 'w') === (candidateColor === 'white');
    const profile = isCandidate ? candidateProfile : anchorProfile;
    const engine = isCandidate ? candidateEngine : referenceEngine;
    await engine.configure(profile);
    const uciMove = await engine.search(chess.fen(), profile.moveTimeMs);
    try {
      chess.move({ from: uciMove.slice(0, 2), to: uciMove.slice(2, 4), promotion: uciMove[4] });
    } catch (error) {
      throw new Error(`Stockfish returned illegal benchmark move ${uciMove} from ${chess.fen()}: ${error}`);
    }
    plies++;
  }
  const winner = chess.isCheckmate() ? (chess.turn() === 'w' ? 'black' : 'white') : 'draw';
  const score = winner === 'draw' ? 0.5 : winner === candidateColor ? 1 : 0;
  return { opening: opening.id, candidateColor, result: score === 1 ? 'win' : score === 0 ? 'loss' : 'draw', score, plies, truncated: !chess.isGameOver() };
}

function summarize(games, anchorElo) {
  const score = games.reduce((sum, game) => sum + game.score, 0);
  const scorePercent = score / games.length * 100;
  return { wins: games.filter((game) => game.score === 1).length, draws: games.filter((game) => game.score === 0.5).length, losses: games.filter((game) => game.score === 0).length, score, scorePercent, nativeReferenceSetting: anchorElo };
}

function assertProfilesMatchProduction() {
  const source = fs.readFileSync(CONFIG_SOURCE, 'utf8');
  const profiles = [...source.matchAll(/\{ encounter: (\d+), tierName: '([^']+)', skillLevel: (\d+), moveTimeMs: (\d+) \}/g)]
    .slice(0, CANDIDATES.length)
    .map((match) => ({ encounter: Number(match[1]), tierName: match[2], skillLevel: Number(match[3]), moveTimeMs: Number(match[4]) }));
  if (profiles.length !== CANDIDATES.length || profiles.some((profile, index) => {
    const candidate = CANDIDATES[index];
    return profile.encounter !== index + 1 || profile.skillLevel !== candidate.skillLevel || profile.moveTimeMs !== candidate.moveTimeMs;
  })) throw new Error('Benchmark candidate settings no longer match the first three production encounter profiles. Update the paired benchmark before running it.');
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'checkmate-strength-'));
  try {
    execFileSync('tar', ['-xzf', SOURCE_ARCHIVE, '-C', temp,
      'stockfish.js-19.0.2/index.js', 'stockfish.js-19.0.2/scripts/findEngine.js', 'stockfish.js-19.0.2/package.json']);
    const packageDir = path.join(temp, 'stockfish.js-19.0.2');
    const binDir = path.join(packageDir, 'bin');
    fs.mkdirSync(binDir, { recursive: true });
    fs.copyFileSync(ENGINE_JS, path.join(binDir, 'stockfish-19-lite-single.js'));
    fs.copyFileSync(ENGINE_WASM, path.join(binDir, 'stockfish-19-lite-single.wasm'));
    fs.copyFileSync(ENGINE_WASM, path.join(binDir, 'stockfish.wasm'));

    const enginePath = path.join(binDir, 'stockfish-19-lite-single.js');
    const candidateEngine = new UciProcess(packageDir, enginePath);
    const referenceEngine = new UciProcess(packageDir, enginePath);
    await Promise.all([candidateEngine.initialize(), referenceEngine.initialize()]);
    const output = [];
    const startedAt = new Date().toISOString();
    const wallStart = performance.now();
    for (const candidate of CANDIDATES) {
      const anchorElo = candidate.referenceElo;
        const games = [];
        for (const opening of OPENINGS) {
          for (const candidateColor of ['white', 'black']) {
        games.push(await playGame(candidateEngine, referenceEngine, candidate, anchorElo, candidateColor, opening));
          }
        }
        output.push({ candidate, nativeAnchor: { uciElo: anchorElo }, games, ...summarize(games, anchorElo) });
        console.log(`${candidate.id} (${candidate.skillLevel}/${candidate.moveTimeMs}ms) vs native UCI_Elo ${anchorElo}: ${games.map((game) => game.score.toFixed(1)).join(',')}; score ${output.at(-1).scorePercent.toFixed(1)}%`);
    }
    const report = {
      schemaVersion: 1,
      startedAt,
      elapsedSeconds: Math.round((performance.now() - wallStart) / 1000),
      engine: 'Stockfish 19 Lite single-threaded WASM, exact project bundle',
      engineVersion: 'stockfish@19.0.2',
      machine: { platform: process.platform, release: os.release(), architecture: os.arch(), logicalCores: os.cpus().length, cpuModel: os.cpus()[0]?.model ?? 'unreported', node: process.version },
      provenance: 'revival/dist/engine/PROVENANCE.txt; corresponding upstream source archive included with bundle',
      controller: 'UCI_LimitStrength false + Skill Level for candidate; UCI_LimitStrength true + UCI_Elo for reference; go movetime equals candidate profile moveTimeMs on both sides',
      anchors: 'Internal native Stockfish UCI_Elo settings only. Not human ratings, FIDE ratings, or online-player anchors.',
      gameDesign: { openings: OPENINGS, openingSetId: 'checkmate-stage-6a-v1', randomEngineSeed: 'Stockfish Skill Level has no supported UCI random seed; engine randomness is not repeatable', colors: 'each opening played once per candidate color', maxPlies: MAX_PLIES, maxPlyResult: 'draw, explicitly marked truncated', gamesPerCandidateAnchor: OPENINGS.length * 2 },
      results: output,
      limitations: ['Four games per pair are a smoke-sized sample, not a stable rating calibration; no pool-equivalent Elo point estimate is published.', 'Native UCI_Elo is a documented engine target and does not make this a human-rated pool.', 'The WASM Lite build and local fixed movetime controller are distinct from full Stockfish and any external rating pool.', 'Chess win strength does not measure the game’s check-score quota clear rate.'],
    };
    const target = path.join(ROOT, 'docs', 'opponent-calibration-stage-6a.json');
    fs.writeFileSync(target, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Wrote ${path.relative(ROOT, target)} (${report.elapsedSeconds}s)`);
    candidateEngine.stop();
    referenceEngine.stop();
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

await main();
