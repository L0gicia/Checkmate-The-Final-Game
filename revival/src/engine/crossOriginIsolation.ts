export type IsolationDecision = 'ready' | 'reload-once' | 'fail-closed';

export function scopedServiceWorkerUrls(appRoot: string): { scope: string; script: string } {
  const root = new URL(appRoot);
  if (!root.pathname.endsWith('/')) root.pathname += '/';
  if (root.pathname === '/') throw new Error('Refusing origin-wide service-worker scope; serve Checkmate beneath /Checkmate-The-Final-Game/.');
  if (!root.pathname.endsWith('/Checkmate-The-Final-Game/')) throw new Error('Refusing service-worker registration outside the Checkmate app folder.');
  return { scope: root.href, script: new URL('coi-serviceworker.js', root).href };
}

export function isolationBootstrapDecision(input: { isolated: boolean; controller: boolean; reloadAttempted: boolean }): IsolationDecision {
  if (input.isolated) return 'ready';
  return input.reloadAttempted ? 'fail-closed' : 'reload-once';
}

const RELOAD_KEY = 'checkmate.coi.reload.v1';

/** Installs only beneath this app path. The caller must keep gameplay disabled until this resolves true. */
export async function ensureAppIsolation(): Promise<boolean> {
  if (globalThis.crossOriginIsolated) { sessionStorage.removeItem(RELOAD_KEY); return true; }
  if (!('serviceWorker' in navigator) || !window.isSecureContext) throw new Error('This browser cannot provide the required secure local engine isolation.');
  const appRoot = new URL('./', document.baseURI);
  const urls = scopedServiceWorkerUrls(appRoot.href);
  const registration = await navigator.serviceWorker.register(urls.script, { scope: urls.scope, updateViaCache: 'none' });
  if (registration.scope !== urls.scope) throw new Error('The local isolation worker did not register at the exact app path.');
  await navigator.serviceWorker.ready;
  const attempted = sessionStorage.getItem(RELOAD_KEY) === '1';
  if (isolationBootstrapDecision({ isolated: globalThis.crossOriginIsolated, controller: !!navigator.serviceWorker.controller, reloadAttempted: attempted }) === 'ready') {
    sessionStorage.removeItem(RELOAD_KEY);
    return true;
  }
  if (attempted) throw new Error('Cross-origin isolation did not activate after one controlled reload; local engine startup was stopped.');
  sessionStorage.setItem(RELOAD_KEY, '1');
  window.location.reload();
  return false;
}
