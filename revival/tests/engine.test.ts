import { describe, expect, it } from 'vitest';
import { ANTE_ENGINE_CONFIGS, getAnteEngineConfig } from '../src/engine/anteStrength';
import { UciEngine, type WorkerLike } from '../src/engine/uciEngine';

class FakeWorker implements WorkerLike {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { message?: string }) => void) | null = null;
  commands: string[] = [];
  autoBestMove = true;
  autoUci = true;
  autoReady = true;
  bestMove = 'e7e5';
  postMessage(message: string) {
    this.commands.push(message);
    queueMicrotask(() => {
      if (message === 'uci') {
        if (this.autoUci) for (const line of ['id name Test Stockfish', 'option name UCI_Elo type spin default 1320 min 500 max 2850', 'option name Skill Level type spin default 20 min 0 max 20', 'option name Threads type spin default 1 min 1 max 4', 'option name UCI_LimitStrength type check default false', 'uciok']) this.onmessage?.({ data: line });
      } else if (message === 'isready' && this.autoReady) this.onmessage?.({ data: 'readyok' });
      else if (message.startsWith('go ') && this.autoBestMove) this.onmessage?.({ data: `bestmove ${this.bestMove}` });
      else if (message === 'stop') this.onmessage?.({ data: 'bestmove e7e5' });
    });
  }
  terminate() {}
}

describe('local engine ante settings and UCI bridge', () => {
  it('uses the owner-approved per-ante base Elo targets and per-blind multipliers', () => {
    const expected = [
      [500, 550, 600], [700, 770, 840], [900, 990, 1080], [1100, 1210, 1320],
      [1400, 1540, 1680], [1700, 1870, 2040], [2100, 2310, 2520], [2500, 2750, 3000],
    ];
    for (let ante = 1; ante <= 8; ante++) {
      const configs = ANTE_ENGINE_CONFIGS.slice((ante - 1) * 3, ante * 3);
      expect(configs.map((config) => config.mode)).toEqual(['native-elo', 'native-elo', 'native-elo']);
      expect(configs.map((config) => config.baseRating)).toEqual(Array(3).fill(expected[ante - 1][0]));
      expect(configs.map((config) => config.approximateTargetElo)).toEqual(expected[ante - 1]);
      expect(configs.map((config) => config.mode === 'native-elo' ? config.targetElo : null)).toEqual(expected[ante - 1].map((rating) => Math.min(2850, rating)));
    }
    expect(ANTE_ENGINE_CONFIGS[23]).toMatchObject({ baseRating: 2500, approximateTargetElo: 3000, mode: 'native-elo', targetElo: 2850 });
  });
  it('preserves Ante 1 and uses native UCI_Elo for every later configured blind', () => {
    expect(ANTE_ENGINE_CONFIGS.slice(0, 3).map((config) => config.mode)).toEqual(['native-elo', 'native-elo', 'native-elo']);
    expect(ANTE_ENGINE_CONFIGS[0]).toMatchObject({ approximateTargetElo: 500, targetElo: 500, moveTimeMs: 200 });
    expect(ANTE_ENGINE_CONFIGS.slice(1, 3).map((config) => config.mode === 'native-elo' ? config.targetElo : null)).toEqual([550, 600]);
    expect(ANTE_ENGINE_CONFIGS.slice(0, 3).map((config) => config.moveTimeMs)).toEqual([200, 400, 600]);
    expect(ANTE_ENGINE_CONFIGS).toHaveLength(24);
    expect(ANTE_ENGINE_CONFIGS.slice(3).every((config) => config.mode === 'native-elo' && config.status === 'provisional')).toBe(true);
    expect(getAnteEngineConfig(2).mode).toBe('native-elo');
    expect(getAnteEngineConfig(3).mode).toBe('native-elo');
    expect(() => getAnteEngineConfig(25)).toThrow(RangeError);
  });

  it('keeps the opener explicit and increases each later blind target within the bundled range', () => {
    const configured = ANTE_ENGINE_CONFIGS.slice(0, 3);
    expect(configured.map((config) => config.moveTimeMs)).toEqual([200, 400, 600]);
    expect(configured.every((config) => config.mode === 'native-elo')).toBe(true);
    const targets = configured.map((config) => config.mode === 'native-elo' ? config.targetElo : 0);
    expect(targets).toEqual([500, 550, 600]);
    const laterTargets = Array.from({ length: 7 }, (_, anteOffset) => Array.from({ length: 3 }, (_, slot) => {
      const config = ANTE_ENGINE_CONFIGS[3 + anteOffset * 3 + slot];
      return config.mode === 'native-elo' ? config.targetElo : -1;
    }));
    expect(laterTargets[0]).toEqual([700, 770, 840]);
    expect(laterTargets[6]).toEqual([2500, 2750, 2850]);
    for (let slot = 0; slot < 3; slot++) {
      const curve = [targets[slot], ...laterTargets.map((ante) => ante[slot])];
      for (let index = 1; index < curve.length; index++) expect(curve[index]).toBeGreaterThan(curve[index - 1]);
    }
    expect(Math.max(...laterTargets.flat())).toBeLessThanOrEqual(2850);
    expect(ANTE_ENGINE_CONFIGS[23]).toMatchObject({ status: 'provisional', mode: 'native-elo', targetElo: 2850 });
  });

  it('keeps every ladder setting inside the observed UCI option ranges', () => {
    for (const config of ANTE_ENGINE_CONFIGS) {
      expect(config.moveTimeMs).toBeGreaterThan(0);
      expect(config.targetElo).toBeGreaterThanOrEqual(500);
      expect(config.targetElo).toBeLessThanOrEqual(2850);
    }
  });

  it('sends the configured strength and returns the engine UCI move', async () => {
    const worker = new FakeWorker();
    const engine = new UciEngine(worker);
    const move = await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 850, 6);
    expect(move).toBe('e7e5');
    expect(worker.commands).toContain('setoption name UCI_LimitStrength value false');
    expect(worker.commands).not.toContain('setoption name UCI_Elo value 1500');
    expect(worker.commands).toContain('setoption name Skill Level value 6');
    expect(worker.commands.indexOf('setoption name UCI_LimitStrength value false')).toBeLessThan(worker.commands.indexOf('setoption name Skill Level value 6'));
    expect(worker.commands).toContain('go movetime 850');
  });

  it('uses the actual native UCI_Elo option and switches back safely to Skill Level', async () => {
    const worker = new FakeWorker();
    const engine = new UciEngine(worker);
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    expect(await engine.search(fen, 400, { mode: 'native-elo', targetElo: 1500 })).toBe('e7e5');
    expect(await engine.search(fen, 600, { mode: 'native-elo', targetElo: 1900 })).toBe('e7e5');
    expect(await engine.search(fen, 200, { mode: 'skill', skillLevel: 0 })).toBe('e7e5');
    expect(worker.commands).toContain('setoption name UCI_LimitStrength value true');
    expect(worker.commands).toContain('setoption name UCI_Elo value 1500');
    expect(worker.commands).toContain('setoption name UCI_Elo value 1900');
    expect(worker.commands).toContain('setoption name UCI_LimitStrength value false');
    expect(worker.commands).toContain('setoption name Skill Level value 0');
    expect(worker.commands.indexOf('setoption name UCI_LimitStrength value true')).toBeLessThan(worker.commands.indexOf('setoption name UCI_Elo value 1500'));
  });

  it('rejects native targets outside the bundled engine advertised UCI range', async () => {
    const worker = new FakeWorker();
    const engine = new UciEngine(worker);
    await expect(engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 300, { mode: 'native-elo', targetElo: 499 })).rejects.toThrow(/outside the engine's advertised range/);
    expect(worker.commands.some((command) => command.startsWith('go '))).toBe(false);
  });

  it('sends the first later and final provisional targets through the native UCI path', async () => {
    const worker = new FakeWorker();
    const engine = new UciEngine(worker);
    for (const encounter of [4, 24]) {
      const config = getAnteEngineConfig(encounter);
      expect(config.mode).toBe('native-elo');
      if (config.mode === 'native-elo') await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', config.moveTimeMs, config);
    }
    expect(worker.commands).toContain('setoption name UCI_Elo value 700');
    expect(worker.commands).toContain('setoption name UCI_Elo value 2850');
    expect(worker.commands).toContain('go movetime 650');
    expect(worker.commands).toContain('go movetime 1650');
  });

  it('pins the local WASM engine to one advertised worker thread without changing strength controls', async () => {
    const worker = new FakeWorker();
    const engine = new UciEngine(worker, {}, { threads: 1 });
    expect(await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 400, { mode: 'native-elo', targetElo: 1500 })).toBe('e7e5');
    expect(worker.commands).toContain('setoption name Threads value 1');
    expect(worker.commands).toContain('setoption name UCI_LimitStrength value true');
    expect(worker.commands).toContain('setoption name UCI_Elo value 1500');
    expect(worker.commands.indexOf('setoption name Threads value 1')).toBeLessThan(worker.commands.indexOf('isready'));
  });

  it('cancels a pending search so a stale ante cannot use its reply', async () => {
    const worker = new FakeWorker();
    worker.autoBestMove = false;
    const engine = new UciEngine(worker);
    const pending = engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 700);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(worker.commands).toContain('go movetime 700');
    expect(await engine.stop()).toBeNull();
    expect(await pending).toBeNull();
  });

  it('rejects a Skill Level outside the engine-advertised range', async () => {
    const worker = new FakeWorker();
    const engine = new UciEngine(worker);
    await expect(engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 300, 21)).rejects.toThrow(RangeError);
    expect(worker.commands.some((command) => command.startsWith('go '))).toBe(false);
  });

  it('accepts the signed Skill Level range advertised by pinned Fairy-Stockfish', async () => {
    const worker = new FakeWorker();
    worker.postMessage = (message: string) => {
      worker.commands.push(message);
      queueMicrotask(() => {
        if (message === 'uci') for (const line of ['option name UCI_Elo type spin default 1350 min 500 max 2850', 'option name Skill Level type spin default 20 min -20 max 20', 'option name Threads type spin default 1 min 1 max 512', 'option name UCI_LimitStrength type check default false', 'uciok']) worker.onmessage?.({ data: line });
        else if (message === 'isready') worker.onmessage?.({ data: 'readyok' });
        else if (message.startsWith('go ')) worker.onmessage?.({ data: 'bestmove e7e5' });
      });
    };
    expect(await new UciEngine(worker, {}, { threads: 1 }).search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 200, { mode: 'skill', skillLevel: 0 })).toBe('e7e5');
    expect(worker.commands).toContain('setoption name Skill Level value 0');
  });

  it('settles UCI handshake and ready failures with bounded errors', async () => {
    const noUci = new FakeWorker(); noUci.autoUci = false;
    await expect(new UciEngine(noUci, { handshakeMs: 10 }).initialize()).rejects.toThrow(/did not answer its UCI handshake/);
    const noReady = new FakeWorker(); noReady.autoReady = false;
    await expect(new UciEngine(noReady, { readyMs: 10 }).initialize()).rejects.toThrow(/did not become ready/);
  });

  it('rejects worker death, malformed bestmove and search timeout instead of returning a silent null', async () => {
    const dead = new FakeWorker(); dead.autoBestMove = false;
    const deadEngine = new UciEngine(dead, { searchGraceMs: 50 });
    const deadSearch = deadEngine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 10);
    await new Promise((resolve) => setTimeout(resolve, 0));
    dead.onerror?.({ message: 'worker crashed' });
    await expect(deadSearch).rejects.toThrow('worker crashed');

    const malformed = new FakeWorker(); malformed.bestMove = 'banana';
    await expect(new UciEngine(malformed).search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 10)).rejects.toThrow(/malformed bestmove/);

    const stalled = new FakeWorker(); stalled.autoBestMove = false;
    await expect(new UciEngine(stalled, { searchGraceMs: 10 }).search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 1)).rejects.toThrow(/search timed out/);
  });

  it('settles a cancelled search and ignores a late bestmove', async () => {
    const worker = new FakeWorker(); worker.autoBestMove = false;
    const engine = new UciEngine(worker, { cancelMs: 20 });
    const pending = engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 500);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await engine.stop()).toBeNull();
    expect(await pending).toBeNull();
    worker.onmessage?.({ data: 'bestmove e7e5' });
    expect(worker.commands).toContain('stop');
  });
});
