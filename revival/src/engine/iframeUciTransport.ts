import type { WorkerLike } from './uciEngine';
import { isEngineVariant } from './variants';

export function isAllowedUciCommand(command: string): boolean {
  if (command.length > 16_384 || /[\r\n\u0000]/.test(command)) return false;
  return command === 'uci' || command === 'isready' || command === 'stop' || command === 'quit'
    || /^setoption name UCI_Variant value [a-z-]+$/.test(command) && isEngineVariant(command.slice('setoption name UCI_Variant value '.length))
    || /^setoption name (?:Threads|UCI_Elo) value \d+$/.test(command)
    || /^setoption name Skill Level value -?\d+$/.test(command)
    || /^setoption name UCI_LimitStrength value (?:true|false)$/.test(command)
    || /^position fen [a-zA-Z0-9/ -]+$/.test(command)
    || /^go movetime (?:[1-9]\d{0,4})$/.test(command);
}

type HostMessage = { type: 'ready' } | { type: 'uci-line'; line: string } | { type: 'error'; message: string };

/** Message-only UCI transport to a same-origin engine host browsing context. */
export class IframeUciTransport implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null;
  onerror: WorkerLike['onerror'] = null;
  readonly ready: Promise<void>;
  private resolveReady!: () => void;
  private rejectReady!: (error: Error) => void;
  private readonly frame: HTMLIFrameElement;
  private readonly timeout: ReturnType<typeof setTimeout>;
  private closed = false;
  private readonly receive = (event: MessageEvent<unknown>) => {
    if (event.origin !== location.origin || event.source !== this.frame.contentWindow) return;
    const data = event.data as HostMessage | null;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'ready') { clearTimeout(this.timeout); this.resolveReady(); return; }
    if (data.type === 'uci-line' && typeof data.line === 'string' && data.line.length <= 16_384) {
      this.onmessage?.({ data: data.line }); return;
    }
    if (data.type === 'error' && typeof data.message === 'string') this.fail(data.message);
  };

  static async create(hostUrl: string, startupMs = 15_000): Promise<IframeUciTransport> {
    const url = new URL(hostUrl, location.href);
    const appRoot = new URL('./', document.baseURI);
    const expectedHost = new URL('engine-host.html', appRoot);
    if (url.origin !== location.origin || url.pathname !== expectedHost.pathname || url.search || url.hash) {
      throw new Error('The local engine host must be same-origin and remain inside the Checkmate app folder.');
    }
    const transport = new IframeUciTransport(url.href, startupMs);
    await transport.ready;
    return transport;
  }

  private constructor(url: string, startupMs: number) {
    this.frame = document.createElement('iframe');
    this.frame.hidden = true;
    this.frame.title = 'Local Fairy-Stockfish engine context';
    this.ready = new Promise<void>((resolve, reject) => { this.resolveReady = resolve; this.rejectReady = reject; });
    window.addEventListener('message', this.receive);
    this.timeout = setTimeout(() => this.fail('The isolated local engine context did not become ready in time.'), startupMs);
    this.frame.addEventListener('error', () => this.fail('The isolated local engine document could not be loaded.'));
    this.frame.src = url;
    document.body.append(this.frame);
  }

  private fail(message: string) {
    if (this.closed) return;
    this.rejectReady(new Error(message));
    this.onerror?.({ message });
    this.terminate();
  }

  postMessage(command: string): void {
    if (this.closed) throw new Error('The local engine context is closed.');
    if (!isAllowedUciCommand(command)) throw new Error('The local engine bridge rejected an unsupported UCI command.');
    const host = this.frame.contentWindow;
    if (!host) throw new Error('The local engine context is unavailable.');
    host.postMessage({ type: 'uci-command', command }, location.origin);
  }

  terminate(): void {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timeout);
    const host = this.frame.contentWindow;
    host?.postMessage({ type: 'terminate' }, location.origin);
    window.removeEventListener('message', this.receive);
    this.frame.remove();
    this.onmessage = null;
    this.onerror = null;
  }
}
