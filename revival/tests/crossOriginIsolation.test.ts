import { describe, expect, it } from 'vitest';
import { isolationBootstrapDecision, scopedServiceWorkerUrls } from '../src/engine/crossOriginIsolation';
import { isAllowedUciCommand } from '../src/engine/iframeUciTransport';

describe('scoped cross-origin isolation bootstrap', () => {
  it('only derives a non-root application path and exact worker scope', () => {
    expect(scopedServiceWorkerUrls('https://example.test/Checkmate-The-Final-Game/')).toEqual({
      scope: 'https://example.test/Checkmate-The-Final-Game/',
      script: 'https://example.test/Checkmate-The-Final-Game/coi-serviceworker.js',
    });
    expect(() => scopedServiceWorkerUrls('https://example.test/')).toThrow(/origin-wide/);
    expect(() => scopedServiceWorkerUrls('https://example.test/unrelated/')).toThrow(/outside the Checkmate app folder/);
  });

  it('proceeds with server-provided isolation and permits at most one controlled reload', () => {
    expect(isolationBootstrapDecision({ isolated: true, controller: false, reloadAttempted: false })).toBe('ready');
    expect(isolationBootstrapDecision({ isolated: false, controller: false, reloadAttempted: false })).toBe('reload-once');
    expect(isolationBootstrapDecision({ isolated: false, controller: true, reloadAttempted: true })).toBe('fail-closed');
  });

  it('allows only bounded UCI protocol strings across the engine-host bridge', () => {
    expect(isAllowedUciCommand('uci')).toBe(true);
    expect(isAllowedUciCommand('setoption name Threads value 1')).toBe(true);
    expect(isAllowedUciCommand('position fen rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1')).toBe(true);
    expect(isAllowedUciCommand('go movetime 600')).toBe(true);
    expect(isAllowedUciCommand('setoption name UCI_Variant value chess')).toBe(true);
    expect(isAllowedUciCommand('setoption name UCI_Variant value checkmate-high-ground')).toBe(true);
    expect(isAllowedUciCommand('setoption name UCI_Variant value kingofthehill')).toBe(false);
    expect(isAllowedUciCommand('setoption name UCI_Variant value 3check')).toBe(false);
    expect(isAllowedUciCommand('setoption name UCI_Variant value arbitrary')).toBe(false);
    expect(isAllowedUciCommand('setoption name UCI_Elo value true')).toBe(false);
    expect(isAllowedUciCommand('go movetime 0')).toBe(false);
    expect(isAllowedUciCommand('importScripts("evil.js")')).toBe(false);
    expect(isAllowedUciCommand('uci\nquit')).toBe(false);
    expect(isAllowedUciCommand(`position fen ${'a'.repeat(16_385)}`)).toBe(false);
  });
});
