import { describe, expect, it } from 'vitest';
import { ANTE_ENGINE_CONFIGS, engineStrengthForRequestedElo, getAnteEngineConfig, getEncounterEngineConfig, opponentSettingLabel } from '../src/engine/anteStrength';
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
        if (this.autoUci) for (const line of ['id name Test Stockfish', 'option name UCI_Elo type spin default 1320 min 500 max 2850', 'option name Skill Level type spin default 20 min 0 max 20', 'option name Threads type spin default 1 min 1 max 4', 'option name UCI_LimitStrength type check default false', 'option name UCI_Variant type combo default chess var chess var checkmate-high-ground', 'uciok']) this.onmessage?.({ data: line });
      } else if (message === 'isready' && this.autoReady) this.onmessage?.({ data: 'readyok' });
      else if (message.startsWith('go ') && this.autoBestMove) this.onmessage?.({ data: `bestmove ${this.bestMove}` });
      else if (message === 'stop') this.onmessage?.({ data: 'bestmove e7e5' });
    });
  }
  terminate() {}
}

describe('local engine ante settings and UCI bridge', () => {
  it('maps all 24 exact ladder settings and the one-based engine API', () => {
    const expectedTargets = [
      [500, 550, 600], [700, 770, 840], [900, 990, 1080], [1100, 1210, 1320],
      [1400, 1540, 1680], [1700, 1870, 2040], [2100, 2310, 2520], [2500, 2750, 3000],
    ];
    const expectedMoveTimes = [200, 400, 600, ...Array.from({ length: 21 }, (_, index) => 650 + index * 50)];
    for (let ante = 1; ante <= 8; ante++) {
      const configs = ANTE_ENGINE_CONFIGS.slice((ante - 1) * 3, ante * 3);
      expect(configs.map((config) => config.mode), `Ante ${ante} mode`).toEqual(expectedTargets[ante - 1].map((rating) => rating > 2850 ? 'engine-ceiling' : 'native-elo'));
      expect(configs.map((config) => config.baseRating), `Ante ${ante} base rating`).toEqual(Array(3).fill(expectedTargets[ante - 1][0]));
      expect(configs.map((config) => config.approximateTargetElo), `Ante ${ante} target rating`).toEqual(expectedTargets[ante - 1]);
      expect(configs.map((config) => config.mode === 'native-elo' ? config.targetElo : null), `Ante ${ante} native UCI rating`).toEqual(expectedTargets[ante - 1].map((rating) => rating <= 2850 ? rating : null));
      expect(configs.map((config) => config.status), `Ante ${ante} status`).toEqual(Array(3).fill(ante === 1 ? 'configured' : 'provisional'));
      expect(configs.map((config) => config.moveTimeMs), `Ante ${ante} move times`).toEqual(expectedMoveTimes.slice((ante - 1) * 3, ante * 3));
    }
    expect(ANTE_ENGINE_CONFIGS).toHaveLength(24);
    expect(getAnteEngineConfig(1)).toEqual(ANTE_ENGINE_CONFIGS[0]);
    expect(getAnteEngineConfig(2).mode).toBe('native-elo');
    expect(getAnteEngineConfig(3).mode).toBe('native-elo');
    expect(() => getAnteEngineConfig(25)).toThrow(RangeError);
  });

  it('keeps the opener explicit and increases each later blind target within the bundled range', () => {
    for (let slot = 0; slot < 3; slot++) {
      const curve = Array.from({ length: 8 }, (_, ante) => ANTE_ENGINE_CONFIGS[ante * 3 + slot].approximateTargetElo!);
      for (let index = 1; index < curve.length; index++) expect(curve[index]).toBeGreaterThan(curve[index - 1]);
    }
    expect(ANTE_ENGINE_CONFIGS.filter((config) => config.mode === 'native-elo').every((config) => config.targetElo <= 2850)).toBe(true);
    expect(ANTE_ENGINE_CONFIGS[23]).toMatchObject({ status: 'provisional', mode: 'engine-ceiling', requestedTargetElo: 3000, ceilingElo: 2850, skillLevel: 20 });
  });

  it('keeps every ladder setting inside the observed UCI option ranges', () => {
    for (const config of ANTE_ENGINE_CONFIGS) {
      expect(config.moveTimeMs).toBeGreaterThan(0);
      if (config.mode === 'native-elo') { expect(config.targetElo).toBeGreaterThanOrEqual(500); expect(config.targetElo).toBeLessThanOrEqual(2850); }
      if (config.mode === 'engine-ceiling') { expect(config.requestedTargetElo).toBeGreaterThan(config.ceilingElo); expect(config.skillLevel).toBe(20); }
    }
  });

  it('keeps exactly 2850 native and sends above-ceiling requests through the unrestricted UCI profile', async () => {
    expect(engineStrengthForRequestedElo(2850)).toEqual({ mode: 'native-elo', targetElo: 2850 });
    expect(engineStrengthForRequestedElo(2851)).toEqual({ mode: 'engine-ceiling', requestedTargetElo: 2851, ceilingElo: 2850, skillLevel: 20 });
    const nativeWorker = new FakeWorker();
    await new UciEngine(nativeWorker).search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 600, engineStrengthForRequestedElo(2850));
    expect(nativeWorker.commands).toContain('setoption name UCI_LimitStrength value true');
    expect(nativeWorker.commands).toContain('setoption name UCI_Elo value 2850');
    const aboveWorker = new FakeWorker();
    await new UciEngine(aboveWorker).search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 600, engineStrengthForRequestedElo(2851));
    expect(aboveWorker.commands).toContain('setoption name UCI_LimitStrength value false');
    expect(aboveWorker.commands).toContain('setoption name Skill Level value 20');
    expect(aboveWorker.commands.some((command) => command.startsWith('setoption name UCI_Elo'))).toBe(false);
    expect(aboveWorker.commands).toContain('go movetime 600');
  });

  it('applies Wise to the un-clamped ordinary Boss target and selects unrestricted ceiling mode', () => {
    expect(getEncounterEngineConfig(2, 'the-wise')).toMatchObject({ mode: 'native-elo', baseRating: 500, approximateTargetElo: 900, targetElo: 900 });
    const late = getEncounterEngineConfig(23, 'the-wise');
    expect(late).toMatchObject({ mode: 'engine-ceiling', baseRating: 2500, approximateTargetElo: 4500, requestedTargetElo: 4500, ceilingElo: 2850, skillLevel: 20 });
    expect(opponentSettingLabel(late)).toContain('Requested target 4500 exceeds the bundled UCI_Elo ceiling 2850; unrestricted search at Skill Level 20');
  });

  it('cycles Punisher requests through three unrestricted Black turns and two normal turns', async () => {
    const ordinary = getEncounterEngineConfig(2);
    for (const cyclePosition of [0, 1, 2]) {
      expect(getEncounterEngineConfig(2, 'the-punisher', false, cyclePosition)).toMatchObject({
        mode: 'engine-ceiling', requestedTargetElo: 3200, ceilingElo: 2850, skillLevel: 20,
      });
    }
    for (const cyclePosition of [3, 4]) {
      expect(getEncounterEngineConfig(2, 'the-punisher', false, cyclePosition)).toEqual(ordinary);
    }
    expect(getEncounterEngineConfig(2, 'the-punisher', true, 0)).toEqual(ordinary);
    expect(getEncounterEngineConfig(1, 'the-punisher', false, 0)).toEqual(getEncounterEngineConfig(1));
    const strong = getEncounterEngineConfig(2, 'the-punisher', false, 0);
    expect(opponentSettingLabel(strong)).toContain('Requested target 3200 exceeds');
    const worker = new FakeWorker();
    await new UciEngine(worker).search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', strong.moveTimeMs, strong);
    expect(worker.commands).toContain('setoption name UCI_LimitStrength value false');
    expect(worker.commands).toContain('setoption name Skill Level value 20');
    expect(worker.commands.some((command) => command.startsWith('setoption name UCI_Elo'))).toBe(false);
  });

  it('configures AI as native full strength with no artificial Elo target', () => {
    const config = getEncounterEngineConfig(23, 'the-ai');
    expect(config.mode).toBe('full-strength');
    expect(opponentSettingLabel(config)).toContain('Fairy-Stockfish full strength');
    expect(opponentSettingLabel(config)).not.toContain('UCI_Elo');
    const worker = new FakeWorker();
    const engine = new UciEngine(worker);
    return engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', config.moveTimeMs, config).then((move) => {
      expect(move).toBe('e7e5');
      expect(worker.commands).toContain('setoption name UCI_LimitStrength value false');
      expect(worker.commands.some((command) => command.startsWith('setoption name UCI_Elo'))).toBe(false);
      expect(worker.commands.some((command) => command.startsWith('setoption name Skill Level'))).toBe(false);
    });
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
      await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', config.moveTimeMs, config);
    }
    expect(worker.commands).toContain('setoption name UCI_Elo value 700');
    expect(worker.commands).toContain('setoption name UCI_LimitStrength value false');
    expect(worker.commands).toContain('setoption name Skill Level value 20');
    expect(worker.commands.some((command) => command === 'setoption name UCI_Elo value 3000')).toBe(false);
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

  it('keeps ordinary first searches on orthodox without switching away from the engine default', async () => {
    const worker = new FakeWorker();
    await new UciEngine(worker).search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1', 400);
    expect(worker.commands.some((command) => command.startsWith('setoption name UCI_Variant'))).toBe(false);
    expect(worker.commands).toContain('position fen rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1');
  });

  it('selects only advertised High Ground then explicitly restores orthodox before later play', async () => {
    const worker = new FakeWorker();
    const engine = new UciEngine(worker);
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    expect(await engine.search(fen, 300, 6, 'checkmate-high-ground')).toBe('e7e5');
    expect(await engine.search(fen, 300, 6, 'chess')).toBe('e7e5');
    expect(worker.commands.filter((command) => command.startsWith('setoption name UCI_Variant'))).toEqual([
      'setoption name UCI_Variant value checkmate-high-ground',
      'setoption name UCI_Variant value chess',
    ]);
    expect(worker.commands.indexOf('setoption name UCI_Variant value checkmate-high-ground')).toBeLessThan(worker.commands.indexOf('go movetime 300'));
  });

  it('fails closed when the engine does not advertise High Ground', async () => {
    const worker = new FakeWorker();
    worker.postMessage = (message: string) => {
      worker.commands.push(message);
      queueMicrotask(() => {
        if (message === 'uci') for (const line of ['option name UCI_Elo type spin default 1320 min 500 max 2850', 'option name Skill Level type spin default 20 min 0 max 20', 'option name Threads type spin default 1 min 1 max 4', 'option name UCI_LimitStrength type check default false', 'uciok']) worker.onmessage?.({ data: line });
        else if (message === 'isready') worker.onmessage?.({ data: 'readyok' });
      });
    };
    await expect(new UciEngine(worker).search('8/8/8/8/8/8/8/8 b - - 0 1', 300, 6, 'checkmate-high-ground')).rejects.toThrow(/does not advertise.*checkmate-high-ground/);
    expect(worker.commands.some((command) => command.startsWith('go '))).toBe(false);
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
