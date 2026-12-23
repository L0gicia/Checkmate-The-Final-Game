import { describe, expect, it } from 'vitest';
import { isolationBootstrapDecision, scopedServiceWorkerUrls } from '../src/engine/crossOriginIsolation';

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
});
