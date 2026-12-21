export interface WorkerMessageEvent { data: unknown }
export interface WorkerLike {
  onmessage: ((event: WorkerMessageEvent) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
  postMessage(message: string): void;
  terminate(): void;
}

interface SearchPending {
  resolve: (move: string | null) => void;
  promise: Promise<string | null>;
  cancelled: boolean;
  timeout: ReturnType<typeof setTimeout>;
}

/** Small UCI adapter. A worker is supplied by the browser UI or by a test. */
export class UciEngine {
  private initPromise: Promise<readonly string[]> | null = null;
  private uciResolve: ((lines: readonly string[]) => void) | null = null;
  private uciTimeout: ReturnType<typeof setTimeout> | null = null;
  private uciLines: string[] = [];
  private readyWaiters: Array<() => void> = [];
  private searchPending: SearchPending | null = null;
  private cancelSequence = 0;
  private failure: Error | null = null;

  constructor(private readonly worker: WorkerLike) {
    worker.onmessage = ({ data }) => this.receive(String(data));
    worker.onerror = (event) => {
      this.failure = new Error(event.message || 'The local chess engine worker failed.');
      this.uciResolve = null;
      this.readyWaiters = [];
      if (this.searchPending) {
        clearTimeout(this.searchPending.timeout);
        this.searchPending.resolve(null);
        this.searchPending = null;
      }
    };
  }

  private send(command: string) {
    if (this.failure) throw this.failure;
    this.worker.postMessage(command);
  }

  private receive(line: string) {
    if (line.startsWith('id ') || line.startsWith('option ')) this.uciLines.push(line);
    if (line === 'uciok') {
      if (this.uciTimeout) clearTimeout(this.uciTimeout);
      this.uciTimeout = null;
      const resolve = this.uciResolve;
      this.uciResolve = null;
      resolve?.([...this.uciLines]);
    } else if (line === 'readyok') {
      this.readyWaiters.shift()?.();
    } else if (line.startsWith('bestmove ')) {
      const pending = this.searchPending;
      if (!pending) return;
      clearTimeout(pending.timeout);
      this.searchPending = null;
      const move = line.split(/\s+/)[1];
      pending.resolve(pending.cancelled || move === '(none)' || move === '0000' ? null : move);
    }
  }

  initialize(): Promise<readonly string[]> {
    if (!this.initPromise) {
      this.initPromise = new Promise<readonly string[]>((resolve, reject) => {
        if (this.failure) return reject(this.failure);
        this.uciLines = [];
        this.uciResolve = resolve;
        this.send('uci');
        this.uciTimeout = setTimeout(() => {
          if (this.uciResolve) {
            this.uciResolve = null;
            reject(new Error('The local chess engine did not answer its UCI handshake.'));
          }
        }, 20000);
      }).then(async (lines) => {
        if (!lines.some((line) => /^option name UCI_Elo\s/.test(line))) {
          throw new Error('The bundled engine does not provide the required UCI_Elo strength control.');
        }
        if (!lines.some((line) => /^option name Skill Level\s/.test(line))) {
          throw new Error('The bundled engine does not provide the required Skill Level control.');
        }
        await this.ready();
        return lines;
      });
    }
    return this.initPromise;
  }

  private ready(): Promise<void> {
    if (this.failure) return Promise.reject(this.failure);
    const promise = new Promise<void>((resolve) => this.readyWaiters.push(resolve));
    this.send('isready');
    return promise;
  }

  async search(fen: string, targetUciElo: number, moveTimeMs: number, skillLevel = 20): Promise<string | null> {
    if (this.searchPending) throw new Error('The local chess engine is already searching.');
    const sequence = this.cancelSequence;
    const lines = await this.initialize();
    if (sequence !== this.cancelSequence) return null;
    const option = lines.find((line) => /^option name UCI_Elo\s/.test(line));
    const range = option?.match(/\bmin (\d+) max (\d+)/);
    if (!range || targetUciElo < Number(range[1]) || targetUciElo > Number(range[2])) {
      throw new RangeError(`Configured UCI_Elo ${targetUciElo} is outside the engine's advertised range.`);
    }
    const skillOption = lines.find((line) => /^option name Skill Level\s/.test(line));
    const skillRange = skillOption?.match(/\bmin (\d+) max (\d+)/);
    if (!skillRange || !Number.isInteger(skillLevel) || skillLevel < Number(skillRange[1]) || skillLevel > Number(skillRange[2])) {
      throw new RangeError(`Configured Skill Level ${skillLevel} is outside the engine's advertised range.`);
    }
    this.send('setoption name UCI_LimitStrength value true');
    this.send(`setoption name UCI_Elo value ${targetUciElo}`);
    this.send(`setoption name Skill Level value ${skillLevel}`);
    await this.ready();
    if (sequence !== this.cancelSequence) return null;
    this.send(`position fen ${fen}`);
    let resolveSearch!: (move: string | null) => void;
    const promise = new Promise<string | null>((resolve) => { resolveSearch = resolve; });
    const timeout = setTimeout(() => {
      if (this.searchPending?.promise !== promise) return;
      this.searchPending = null;
      resolveSearch(null);
      this.failure = new Error('The local chess engine search timed out.');
    }, Math.max(moveTimeMs + 20000, 25000));
    this.searchPending = { resolve: resolveSearch, promise, cancelled: false, timeout };
    try { this.send(`go movetime ${moveTimeMs}`); }
    catch (error) {
      clearTimeout(timeout);
      this.searchPending = null;
      throw error;
    }
    return promise;
  }

  stop(): Promise<string | null> {
    this.cancelSequence += 1;
    if (!this.searchPending) return Promise.resolve(null);
    this.searchPending.cancelled = true;
    this.send('stop');
    return this.searchPending.promise;
  }

  terminate() {
    void this.stop();
    this.worker.terminate();
  }
}
