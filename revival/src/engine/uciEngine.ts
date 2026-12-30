import type { EngineVariant } from './variants';

export interface WorkerMessageEvent { data: unknown }
export interface WorkerLike {
  onmessage: ((event: WorkerMessageEvent) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
  postMessage(message: string): void;
  terminate(): void;
}
export interface EngineTimeouts { handshakeMs?: number; readyMs?: number; searchGraceMs?: number; cancelMs?: number }
export interface EngineOptions { threads?: number }
export type EngineStrengthSetting =
  | { readonly mode: 'skill'; readonly skillLevel: number }
  | { readonly mode: 'native-elo'; readonly targetElo: number }
  | { readonly mode: 'engine-ceiling'; readonly requestedTargetElo: number; readonly ceilingElo: number; readonly skillLevel: 20 }
  | { readonly mode: 'full-strength' };
interface ReadyWaiter { resolve: () => void; reject: (error: Error) => void; timeout: ReturnType<typeof setTimeout> }
interface SearchPending {
  resolve: (move: string | null) => void;
  reject: (error: Error) => void;
  promise: Promise<string | null>;
  cancelled: boolean;
  timeout: ReturnType<typeof setTimeout>;
}

const DEFAULT_TIMEOUTS: Required<EngineTimeouts> = { handshakeMs: 8000, readyMs: 5000, searchGraceMs: 5000, cancelMs: 1500 };

/** Small bounded UCI adapter. A failed worker is terminal; UI recovery creates one fresh adapter. */
export class UciEngine {
  private initPromise: Promise<readonly string[]> | null = null;
  private uciResolve: ((lines: readonly string[]) => void) | null = null;
  private uciReject: ((error: Error) => void) | null = null;
  private uciTimeout: ReturnType<typeof setTimeout> | null = null;
  private uciLines: string[] = [];
  private readyWaiters: ReadyWaiter[] = [];
  private searchPending: SearchPending | null = null;
  private cancelSequence = 0;
  private currentVariant: EngineVariant = 'chess';
  private failure: Error | null = null;
  private readonly timeouts: Required<EngineTimeouts>;

  constructor(private readonly worker: WorkerLike, timeouts: EngineTimeouts = {}, private readonly options: EngineOptions = {}) {
    this.timeouts = { ...DEFAULT_TIMEOUTS, ...timeouts };
    worker.onmessage = ({ data }) => this.receive(String(data));
    worker.onerror = (event) => this.fail(new Error(event.message || 'The local chess engine worker failed. Retry the local engine.'));
  }

  private fail(error: Error) {
    if (this.failure) return;
    this.failure = error;
    if (this.uciTimeout) clearTimeout(this.uciTimeout);
    this.uciTimeout = null;
    const rejectUci = this.uciReject;
    this.uciResolve = null;
    this.uciReject = null;
    rejectUci?.(error);
    for (const waiter of this.readyWaiters.splice(0)) { clearTimeout(waiter.timeout); waiter.reject(error); }
    if (this.searchPending) {
      clearTimeout(this.searchPending.timeout);
      const pending = this.searchPending;
      this.searchPending = null;
      pending.reject(error);
    }
  }

  private send(command: string) {
    if (this.failure) throw this.failure;
    try { this.worker.postMessage(command); }
    catch (error) { const failure = new Error(`Could not communicate with the local engine: ${error instanceof Error ? error.message : String(error)}`); this.fail(failure); throw failure; }
  }

  private receive(line: string) {
    if (this.failure) return;
    if (line.startsWith('id ') || line.startsWith('option ')) this.uciLines.push(line);
    if (line === 'uciok') {
      if (this.uciTimeout) clearTimeout(this.uciTimeout);
      this.uciTimeout = null;
      const resolve = this.uciResolve;
      this.uciResolve = null;
      this.uciReject = null;
      resolve?.([...this.uciLines]);
    } else if (line === 'readyok') {
      const waiter = this.readyWaiters.shift();
      if (waiter) { clearTimeout(waiter.timeout); waiter.resolve(); }
    } else if (line.startsWith('bestmove ')) {
      const pending = this.searchPending;
      if (!pending) return;
      const move = line.trim().split(/\s+/)[1];
      if (pending.cancelled) {
        clearTimeout(pending.timeout); this.searchPending = null; pending.resolve(null); return;
      }
      if (!move || !/^(?:[a-h][1-8][a-h][1-8][qrbn]?|\(none\)|0000)$/.test(move)) {
        this.fail(new Error(`The local chess engine returned a malformed bestmove (${line}). Retry the local engine.`)); return;
      }
      clearTimeout(pending.timeout); this.searchPending = null;
      if (move === '(none)' || move === '0000') pending.reject(new Error('The local engine returned no move while Black was expected to move. Retry the local engine.'));
      else pending.resolve(move);
    }
  }

  initialize(): Promise<readonly string[]> {
    if (!this.initPromise) {
      this.initPromise = new Promise<readonly string[]>((resolve, reject) => {
        if (this.failure) { reject(this.failure); return; }
        this.uciLines = [];
        this.uciResolve = resolve;
        this.uciReject = reject;
        this.uciTimeout = setTimeout(() => this.fail(new Error('The local chess engine did not answer its UCI handshake in time. Check the local worker/WASM files, then retry.')), this.timeouts.handshakeMs);
        this.send('uci');
      }).then(async (lines) => {
        if (!lines.some((line) => /^option name Skill Level\s/.test(line))) throw new Error('The bundled engine does not provide the required Skill Level control.');
        if (!lines.some((line) => /^option name UCI_LimitStrength\s/.test(line))) throw new Error('The bundled engine does not provide the required UCI_LimitStrength control.');
        if (this.options.threads !== undefined) {
          const threadOption = lines.find((line) => /^option name Threads\s/.test(line));
          const threadRange = threadOption?.match(/\bmin (\d+) max (\d+)/);
          if (!threadRange || !Number.isInteger(this.options.threads) || this.options.threads < Number(threadRange[1]) || this.options.threads > Number(threadRange[2])) throw new RangeError(`Configured thread count ${this.options.threads} is outside the engine's advertised range.`);
          this.send(`setoption name Threads value ${this.options.threads}`);
        }
        await this.ready();
        return lines;
      });
    }
    return this.initPromise;
  }

  private ready(): Promise<void> {
    if (this.failure) return Promise.reject(this.failure);
    return new Promise<void>((resolve, reject) => {
      const waiter: ReadyWaiter = { resolve, reject, timeout: setTimeout(() => {
        const index = this.readyWaiters.indexOf(waiter);
        if (index >= 0) this.readyWaiters.splice(index, 1);
        const error = new Error('The local chess engine did not become ready in time. Retry the local engine.');
        reject(error);
      }, this.timeouts.readyMs) };
      this.readyWaiters.push(waiter);
      try { this.send('isready'); } catch (error) { clearTimeout(waiter.timeout); this.readyWaiters = this.readyWaiters.filter((pending) => pending !== waiter); reject(error instanceof Error ? error : new Error(String(error))); }
    });
  }

  async search(fen: string, moveTimeMs: number, strength: EngineStrengthSetting | number = 20, variant: EngineVariant = 'chess'): Promise<string | null> {
    if (this.searchPending) throw new Error('The local chess engine is already searching.');
    const sequence = this.cancelSequence;
    const lines = await this.initialize();
    if (sequence !== this.cancelSequence) return null;
    const setting: EngineStrengthSetting = typeof strength === 'number' ? { mode: 'skill', skillLevel: strength } : strength;
    if (setting.mode === 'skill') {
      const skillOption = lines.find((line) => /^option name Skill Level\s/.test(line));
      const skillRange = skillOption?.match(/\bmin (-?\d+) max (-?\d+)/);
      if (!skillRange || !Number.isInteger(setting.skillLevel) || setting.skillLevel < Number(skillRange[1]) || setting.skillLevel > Number(skillRange[2])) throw new RangeError(`Configured Skill Level ${setting.skillLevel} is outside the engine's advertised range.`);
    } else if (setting.mode === 'native-elo') {
      const eloOption = lines.find((line) => /^option name UCI_Elo\s/.test(line));
      const eloRange = eloOption?.match(/\bmin (-?\d+) max (-?\d+)/);
      if (!eloRange || !Number.isInteger(setting.targetElo) || setting.targetElo < Number(eloRange[1]) || setting.targetElo > Number(eloRange[2])) throw new RangeError(`Configured native UCI_Elo target ${setting.targetElo} is outside the engine's advertised range.`);
    } else if (setting.mode === 'engine-ceiling') {
      const eloOption = lines.find((line) => /^option name UCI_Elo\s/.test(line));
      const eloRange = eloOption?.match(/\bmin (-?\d+) max (-?\d+)/);
      const skillOption = lines.find((line) => /^option name Skill Level\s/.test(line));
      const skillRange = skillOption?.match(/\bmin (-?\d+) max (-?\d+)/);
      if (!eloRange || Number(eloRange[2]) !== setting.ceilingElo || !Number.isInteger(setting.requestedTargetElo) || setting.requestedTargetElo <= setting.ceilingElo) throw new RangeError(`Requested engine target ${setting.requestedTargetElo} does not exceed the bundled UCI_Elo ceiling ${setting.ceilingElo}.`);
      if (!skillRange || Number(skillRange[2]) < setting.skillLevel || Number(skillRange[1]) > setting.skillLevel) throw new RangeError(`Configured Skill Level ${setting.skillLevel} is outside the engine's advertised range.`);
    }
    if (!Number.isFinite(moveTimeMs) || moveTimeMs <= 0) throw new RangeError('Engine search time must be a positive finite number.');
    if (variant !== this.currentVariant) {
      const variantOption = lines.find((line) => /^option name UCI_Variant\s/.test(line));
      const advertisedVariants = variantOption?.split(/\bvar\s+/).slice(1).map((item) => item.trim().split(/\s+/)[0]) ?? [];
      if (!advertisedVariants.includes(variant)) throw new Error(`The bundled engine does not advertise the requested ${variant} variant.`);
      this.send(`setoption name UCI_Variant value ${variant}`);
    }
    this.send(`setoption name UCI_LimitStrength value ${setting.mode === 'native-elo' ? 'true' : 'false'}`);
    if (setting.mode === 'native-elo') this.send(`setoption name UCI_Elo value ${setting.targetElo}`);
    else if (setting.mode === 'skill' || setting.mode === 'engine-ceiling') this.send(`setoption name Skill Level value ${setting.skillLevel}`);
    await this.ready();
    this.currentVariant = variant;
    if (sequence !== this.cancelSequence) return null;
    this.send(`position fen ${fen}`);
    let resolveSearch!: (move: string | null) => void;
    let rejectSearch!: (error: Error) => void;
    const promise = new Promise<string | null>((resolve, reject) => { resolveSearch = resolve; rejectSearch = reject; });
    const timeout = setTimeout(() => {
      if (this.searchPending?.promise !== promise) return;
      this.fail(new Error('The local chess engine search timed out. Your move is still pending; retry the local engine.'));
    }, moveTimeMs + this.timeouts.searchGraceMs);
    this.searchPending = { resolve: resolveSearch, reject: rejectSearch, promise, cancelled: false, timeout };
    try { this.send(`go movetime ${moveTimeMs}`); }
    catch (error) { clearTimeout(timeout); this.searchPending = null; throw error; }
    return promise;
  }

  stop(): Promise<string | null> {
    this.cancelSequence += 1;
    if (!this.searchPending) return Promise.resolve(null);
    const pending = this.searchPending;
    pending.cancelled = true;
    clearTimeout(pending.timeout);
    pending.timeout = setTimeout(() => {
      if (this.searchPending !== pending) return;
      this.fail(new Error('The local engine did not stop its search in time. Retry the local engine.'));
    }, this.timeouts.cancelMs);
    try { this.send('stop'); }
    catch (error) { this.fail(error instanceof Error ? error : new Error(String(error))); }
    return pending.promise;
  }

  terminate() {
    void this.stop();
    this.worker.terminate();
    this.fail(new Error('The local chess engine worker was restarted.'));
  }
}
