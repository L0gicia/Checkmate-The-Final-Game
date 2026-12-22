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
        if (this.autoUci) for (const line of ['id name Test Stockfish', 'option name UCI_Elo type spin default 1320 min 1320 max 3190', 'option name Skill Level type spin default 20 min 0 max 20', 'option name UCI_LimitStrength type check default false', 'uciok']) this.onmessage?.({ data: line });
      } else if (message === 'isready' && this.autoReady) this.onmessage?.({ data: 'readyok' });
      else if (message.startsWith('go ') && this.autoBestMove) this.onmessage?.({ data: `bestmove ${this.bestMove}` });
      else if (message === 'stop') this.onmessage?.({ data: 'bestmove e7e5' });
    });
  }
  terminate() {}
}

describe('local engine ante settings and UCI bridge', () => {
  it('increases the configured Stockfish target across Small, Big and Boss', () => {
    expect(ANTE_ENGINE_CONFIGS.slice(0, 3).map((config) => config.skillLevel)).toEqual([0, 5, 8]);
    expect(ANTE_ENGINE_CONFIGS.slice(0, 3).map((config) => config.moveTimeMs)).toEqual([200, 400, 600]);
    expect(ANTE_ENGINE_CONFIGS).toHaveLength(24);
    expect(getAnteEngineConfig(2).skillLevel).toBeGreaterThan(getAnteEngineConfig(1).skillLevel);
    expect(getAnteEngineConfig(3).skillLevel).toBeGreaterThan(getAnteEngineConfig(2).skillLevel);
    expect(() => getAnteEngineConfig(25)).toThrow(RangeError);
  });

  it('keeps configured search budgets progressive and does not alias them to native Elo targets', () => {
    const configured = ANTE_ENGINE_CONFIGS.slice(0, 3);
    expect(configured.map((config) => config.moveTimeMs)).toEqual([200, 400, 600]);
    expect(configured.map((config) => config.skillLevel)).toEqual([0, 5, 8]);
    expect(configured.every((config) => !('uciElo' in config) && !('rating' in config))).toBe(true);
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
