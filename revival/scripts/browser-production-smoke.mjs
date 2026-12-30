import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const chromium = process.env.CHROMIUM_BIN ?? '/usr/bin/chromium';
const appBase = '/Checkmate-The-Final-Game/';
const viewport = { width: 390, height: 844, deviceScaleFactor: 1, mobile: true };
const pause = (ms) => new Promise((resolvePause) => setTimeout(resolvePause, ms));

class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.serial = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.opened = new Promise((resolveOpen, rejectOpen) => {
      this.ws.addEventListener('open', resolveOpen, { once: true });
      this.ws.addEventListener('error', rejectOpen, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result ?? {});
        return;
      }
      for (const listener of this.listeners.get(message.method) ?? []) listener(message.params ?? {});
    });
    this.ws.addEventListener('close', () => {
      for (const pending of this.pending.values()) pending.reject(new Error('Chrome DevTools connection closed'));
      this.pending.clear();
    });
  }

  async call(method, params = {}) {
    await this.opened;
    const id = ++this.serial;
    const response = new Promise((resolveResponse, rejectResponse) => this.pending.set(id, { method, resolve: resolveResponse, reject: rejectResponse }));
    this.ws.send(JSON.stringify({ id, method, params }));
    return response;
  }

  on(method, listener) {
    const listeners = this.listeners.get(method) ?? [];
    listeners.push(listener);
    this.listeners.set(method, listeners);
  }

  close() { this.ws.close(); }
}

async function evaluate(cdp, expression) {
  const response = await cdp.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw new Error(`Browser expression failed: ${response.exceptionDetails.exception?.description ?? response.exceptionDetails.text}`);
  return response.result?.value;
}

async function waitFor(cdp, expression, description, timeoutMs = 35_000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await evaluate(cdp, expression).catch(() => null);
    if (last) return last;
    await pause(100);
  }
  const body = await evaluate(cdp, 'document.body?.innerText?.slice(0,1200) ?? "no body"').catch(() => 'context unavailable');
  throw new Error(`Timed out waiting for ${description}; last=${JSON.stringify(last)}; body=${JSON.stringify(body)}`);
}

async function tap(cdp, selector, label) {
  const point = await evaluate(cdp, `(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return { error: 'missing' };
    element.scrollIntoView({ block: 'center', inline: 'center' });
    const rect = element.getBoundingClientRect();
    return { error: element.disabled ? 'disabled' : '', x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width, height: rect.height };
  })()`);
  assert.equal(point.error, '', `${label} should be enabled`);
  assert(point.width > 0 && point.height > 0 && point.x >= 0 && point.x < viewport.width && point.y >= 0 && point.y < viewport.height,
    `${label} touch point should be visible in phone viewport: ${JSON.stringify(point)}`);
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, x: point.x, y: point.y, radiusX: 2, radiusY: 2, force: 1 }] });
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await pause(60);
}

async function probeEngineHostVariants(cdp) {
  return evaluate(cdp, `new Promise((resolve, reject) => {
    const frame = document.querySelector('iframe[title="Local Fairy-Stockfish engine context"]');
    const host = frame?.contentWindow;
    if (!host) { reject(new Error('Local engine host frame is missing.')); return; }
    const lines = [];
    const onMessage = (event) => {
      if (event.source === host && event.data?.type === 'uci-line') lines.push(String(event.data.line));
    };
    const send = (command) => host.postMessage({ type: 'uci-command', command }, location.origin);
    let stopped = false;
    const waitForLine = (predicate, startAt = lines.length) => new Promise((resolveLine, rejectLine) => {
      const existing = lines.slice(startAt).find(predicate);
      if (existing) { resolveLine(existing); return; }
      const timeout = setTimeout(() => { window.removeEventListener('message', onMessage); rejectLine(new Error('Timed out waiting for variant-probe UCI output.')); }, 10000);
      const poll = () => {
        const found = lines.slice(startAt).find(predicate);
        if (found) { clearTimeout(timeout); resolveLine(found); return; }
        if (!stopped) setTimeout(poll, 10);
      };
      poll();
    });
    const ready = async () => { const startAt = lines.length; send('isready'); await waitForLine((line) => line === 'readyok', startAt); };
    const search = async (fen) => { const startAt = lines.length; send('position fen ' + fen); send('go movetime 150'); return waitForLine((line) => line.startsWith('bestmove '), startAt); };
    window.addEventListener('message', onMessage);
    (async () => {
      const handshakeStart = lines.length;
      send('uci');
      const option = await waitForLine((line) => line.startsWith('option name UCI_Variant '), handshakeStart);
      if (!option.includes('var chess') || !option.includes('var checkmate-high-ground')) throw new Error('Candidate engine did not advertise both allowlisted variants.');
      send('setoption name UCI_Variant value checkmate-high-ground');
      await ready();
      const blackCenter = await search('8/8/8/3k4/8/8/8/7K w - - 0 1');
      if (!/^bestmove (?:\\(none\\)|0000)$/.test(blackCenter)) throw new Error('Black center was not terminal in High Ground: ' + blackCenter);
      const whiteCenter = await search('8/8/8/8/3K4/8/8/7k b - - 0 1');
      if (/^bestmove (?:\\(none\\)|0000)$/.test(whiteCenter)) throw new Error('White center incorrectly ended High Ground: ' + whiteCenter);
      send('setoption name UCI_Variant value chess');
      await ready();
      const orthodox = await search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1');
      if (/^bestmove (?:\\(none\\)|0000)$/.test(orthodox)) throw new Error('Orthodox switch did not restore a legal move.');
      resolve({ advertised: option, blackCenter, whiteCenter, orthodox });
    })().catch(reject).finally(() => { stopped = true; window.removeEventListener('message', onMessage); });
  })`);
}

async function buildProduction() {
  const built = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
  if (built.status !== 0) throw new Error(`npm run build failed with status ${built.status ?? built.error}.`);
  const host = await readFile(path.join(distDir, 'engine-host.html'), 'utf8');
  assert(!host.includes('enable-test-only-variants'), 'Production engine host must not expose a test-only variant control.');
  assert(host.includes('setoption name UCI_Variant value (?:chess|checkmate-high-ground)'), 'Production engine host should allow only orthodox and High Ground variants.');
  const assets = (await readdir(path.join(distDir, 'assets'))).filter((name) => name.endsWith('.js'));
  const bundled = (await Promise.all(assets.map((name) => readFile(path.join(distDir, 'assets', name), 'utf8')))).join('\n');
  for (const forbidden of ['createForEngineContractProbe', 'enable-test-only-variants', 'dev-live-play', 'dev-full-game-test', 'Developer test controls']) {
    assert(!bundled.includes(forbidden), `Production bundle must not contain ${forbidden}.`);
  }
  return { assets, bundleBytes: Buffer.byteLength(bundled) };
}

async function serveProduction({ serveIsolationHeaders = false } = {}) {
  let rootHeaderPlan = [];
  const serverDocumentRequests = [];
  const server = createServer(async (request, response) => {
    try {
      const requestUrl = new URL(request.url ?? '/', 'http://127.0.0.1');
      if (!requestUrl.pathname.startsWith(appBase)) { response.writeHead(404).end('not found'); return; }
      if (requestUrl.pathname === appBase) serverDocumentRequests.push({ url: requestUrl.href, method: request.method,
        fetchMode: request.headers['sec-fetch-mode'] ?? null, fetchSite: request.headers['sec-fetch-site'] ?? null,
        cacheControl: request.headers['cache-control'] ?? null, pragma: request.headers.pragma ?? null,
        userAgent: request.headers['user-agent'] ?? null });
      let relative = decodeURIComponent(requestUrl.pathname.slice(appBase.length));
      if (!relative) relative = 'index.html';
      let file = path.resolve(distDir, relative);
      if (!file.startsWith(`${distDir}${path.sep}`) && file !== path.join(distDir, 'index.html')) { response.writeHead(403).end('forbidden'); return; }
      const metadata = await stat(file);
      if (metadata.isDirectory()) file = path.join(file, 'index.html');
      const ext = path.extname(file);
      const contentType = ext === '.html' ? 'text/html; charset=utf-8'
        : ext === '.js' ? 'text/javascript; charset=utf-8'
          : ext === '.css' ? 'text/css; charset=utf-8'
            : ext === '.wasm' ? 'application/wasm'
              : ext === '.txt' ? 'text/plain; charset=utf-8' : 'application/octet-stream';
      const isAppRoot = requestUrl.pathname === appBase;
      const rootOverride = isAppRoot && rootHeaderPlan.length ? rootHeaderPlan.shift() : undefined;
      const headers = { 'Content-Type': contentType, 'Content-Length': (await stat(file)).size };
      if (rootOverride ?? serveIsolationHeaders) {
        headers['Cross-Origin-Opener-Policy'] = 'same-origin';
        headers['Cross-Origin-Embedder-Policy'] = 'require-corp';
      }
      response.writeHead(200, headers);
      response.end(await readFile(file));
    } catch {
      response.writeHead(404).end('not found');
    }
  });
  await new Promise((resolveListen, rejectListen) => server.once('error', rejectListen).listen(0, '127.0.0.1', resolveListen));
  const address = server.address();
  assert(address && typeof address === 'object', 'Production server should bind a local port.');
  const url = `http://127.0.0.1:${address.port}${appBase}`;
  const response = await fetch(url);
  assert(response.ok, `Production app should serve locally: HTTP ${response.status}`);
  return { server, url, serverDocumentRequests, setRootHeaderPlan(plan) { rootHeaderPlan = [...plan]; } };
}

async function launchChromium(profileDir) {
  const child = spawn(chromium, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--remote-allow-origins=*',
    `--user-data-dir=${profileDir}`, `--window-size=${viewport.width},${viewport.height}`, '--force-device-scale-factor=1',
    '--touch-events=enabled', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
  let output = '';
  let resolveEndpoint;
  const endpointPromise = new Promise((resolve) => { resolveEndpoint = resolve; });
  child.stderr.on('data', (chunk) => {
    output += String(chunk);
    const match = output.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[^\s]+)/);
    if (match) resolveEndpoint(match[1]);
  });
  const endpoint = await Promise.race([endpointPromise, pause(15_000).then(() => { throw new Error(`Headless Chromium did not start: ${output || 'no startup output'}`); })]);
  return { child, endpoint, port: Number(new URL(endpoint).port) };
}

async function attachPage(browser, debugPort) {
  const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank' });
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    const target = targets.find((item) => item.id === targetId);
    if (target?.webSocketDebuggerUrl) return new Cdp(target.webSocketDebuggerUrl);
    await pause(50);
  }
  throw new Error('Chrome did not publish its page target endpoint.');
}

async function main() {
  const production = await buildProduction();
  const isolationRecoveryProbe = process.env.CHECKMATE_COI_RECOVERY === '1';
  const reloadIgnoreCache = process.env.CHECKMATE_COI_RELOAD_BYPASS_CACHE === '1';
  const directHeaderMode = isolationRecoveryProbe || process.env.CHECKMATE_COI_HEADERS === '1';
  const isolationServingMode = isolationRecoveryProbe ? 'direct-header-with-forced-loss-recovery'
    : directHeaderMode ? 'direct-headers-normal-reload' : 'subpath-service-worker';
  const profileDir = await mkdtemp(path.join(tmpdir(), 'checkmate-production-smoke-'));
  let server;
  let chrome;
  let browser;
  let page;
  const pageErrors = [];
  const httpErrors = [];
  const mainNavigations = [];
  const appDocuments = [];
  const runtimeResponses = [];
  const runtimeRequests = [];
  const documentRequests = [];
  const loadingFailures = [];
  const consoleEvents = [];
  const targetEvents = [];
  try {
    const hosted = await serveProduction({ serveIsolationHeaders: directHeaderMode });
    server = hosted.server;
    chrome = await launchChromium(profileDir);
    browser = new Cdp(chrome.endpoint);
    await browser.call('Target.setDiscoverTargets', { discover: true });
    browser.on('Target.targetCreated', (event) => targetEvents.push({ type: 'created', target: event.targetInfo }));
    browser.on('Target.targetDestroyed', (event) => targetEvents.push({ type: 'destroyed', targetId: event.targetId }));
    page = await attachPage(browser, chrome.port);
    await page.call('Runtime.enable');
    await page.call('Page.enable');
    await page.call('Network.enable');
    await page.call('Network.setBypassServiceWorker', { bypass: false });
    await page.call('Emulation.setDeviceMetricsOverride', viewport);
    await page.call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    page.on('Runtime.exceptionThrown', (event) => pageErrors.push(event.exceptionDetails?.exception?.description ?? event.text));
    page.on('Runtime.consoleAPICalled', (event) => {
      const text = (event.args ?? []).map((arg) => arg.value ?? arg.description ?? '').join(' ');
      if (event.type === 'error' || event.type === 'warning') consoleEvents.push({ type: event.type, text });
    });
    page.on('Page.frameNavigated', (event) => { if (!event.frame.parentId) mainNavigations.push({ url: event.frame.url, id: event.frame.id, loaderId: event.frame.loaderId }); });
    page.on('Network.requestWillBeSent', (event) => {
      if (event.type === 'Document' && event.request.url.startsWith(hosted.url)) documentRequests.push({ url: event.request.url, loaderId: event.loaderId, requestId: event.requestId,
        method: event.request.method, fetchMode: event.request.headers?.['Sec-Fetch-Mode'] ?? event.request.headers?.['sec-fetch-mode'] ?? null,
        fetchSite: event.request.headers?.['Sec-Fetch-Site'] ?? event.request.headers?.['sec-fetch-site'] ?? null,
        redirect: event.redirectResponse ? { status: event.redirectResponse.status, url: event.redirectResponse.url, headers: event.redirectResponse.headers } : null });
      if (event.request.url.includes('/engine/') || event.request.url.endsWith('/engine-host.html')) runtimeRequests.push({ url: event.request.url, type: event.type, loaderId: event.loaderId });
    });
    page.on('Network.loadingFailed', (event) => loadingFailures.push({ requestId: event.requestId, errorText: event.errorText, canceled: event.canceled, blockedReason: event.blockedReason, type: event.type }));
    page.on('Network.responseReceived', (event) => {
      if (event.response.status >= 400 && !event.response.url.endsWith('/favicon.ico')) httpErrors.push({ status: event.response.status, url: event.response.url });
      if (event.type === 'Document' && event.response.url.startsWith(hosted.url)) appDocuments.push({ url: event.response.url, status: event.response.status,
        fromServiceWorker: event.response.fromServiceWorker, fromDiskCache: event.response.fromDiskCache, fromPrefetchCache: event.response.fromPrefetchCache,
        headers: event.response.headers });
      if (event.response.url.includes('/engine/') || event.response.url.endsWith('/engine-host.html')) runtimeResponses.push({ url: event.response.url, status: event.response.status, mimeType: event.response.mimeType });
    });

    await page.call('Page.navigate', { url: hosted.url });
    await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'ordinary isolated engine startup after app-scoped bootstrap', 45_000);
    const isolation = await evaluate(page, `({ isolated: crossOriginIsolated, controller: !!navigator.serviceWorker?.controller, sharedArrayBuffer: typeof SharedArrayBuffer !== 'undefined', scope: navigator.serviceWorker?.controller?.scriptURL ?? '', navReloadKey: sessionStorage.getItem('checkmate.coi.reload.v1'), text: document.body.innerText.slice(0,900) })`);
    assert.equal(isolation.isolated, true, `Production app must be cross-origin isolated: ${JSON.stringify(isolation)}`);
    assert.equal(isolation.controller, !directHeaderMode, `Isolation controller state should match the serving mode: ${JSON.stringify(isolation)}`);
    assert.equal(isolation.sharedArrayBuffer, true, 'Pinned WASM shared memory must be available in the app page.');
    if (!directHeaderMode) assert(isolation.scope.includes('/Checkmate-The-Final-Game/coi-serviceworker.js'), `Isolation controller should be the Checkmate-scoped worker: ${isolation.scope}`);
    if (directHeaderMode) {
      assert.equal(mainNavigations.length, 1, `Direct COOP/COEP headers should avoid a bootstrap reload: ${JSON.stringify(mainNavigations)}`);
      assert(appDocuments.some((entry) => entry.url === hosted.url && Object.keys(entry.headers).some((key) => key.toLowerCase() === 'cross-origin-embedder-policy')),
        `Direct-header mode should isolate the initial root document: ${JSON.stringify(appDocuments)}`);
    } else assert(mainNavigations.length >= 2, `Fresh production startup should show the ordinary one-time isolation reload: ${JSON.stringify(mainNavigations)}`);
    assert(appDocuments.some((entry) => Object.keys(entry.headers).some((key) => key.toLowerCase() === 'cross-origin-opener-policy')),
      `Production isolation response headers should be present after the app-scoped reload: ${JSON.stringify(appDocuments)}`);
    assert(!documentTextHasDevMarker(isolation.text), 'Production startup must not show a development fixture.');

    const staticHost = await (await fetch(new URL('engine-host.html', hosted.url))).text();
    assert(!staticHost.includes('enable-test-only-variants'), 'Served production host must not expose a test-only variant control.');
    assert(staticHost.includes('setoption name UCI_Variant value (?:chess|checkmate-high-ground)'), 'Served engine host should allow only orthodox and High Ground variants.');
    assert(runtimeResponses.some((item) => item.url.endsWith('/engine-host.html') && item.status === 200), 'Engine host should load from the built production app.');
    assert(runtimeResponses.some((item) => item.url.endsWith('/stockfish.js') && item.status === 200), 'Pinned engine JS should load in production.');
    assert(runtimeResponses.some((item) => item.url.endsWith('/stockfish.wasm') && item.status === 200), 'Pinned engine WASM should load in production.');
    const variantProbe = await probeEngineHostVariants(page);

    const startup = await evaluate(page, `({ url: location.href, phase: document.querySelector('#transition-title')?.innerText ?? '', hasDevControls: !!document.querySelector('#dev-full-game-test, #dev-test-console, [aria-label="Developer test controls"]'), body: document.body.innerText })`);
    assert(startup.phase.includes('Choose your next encounter'), `A fresh ordinary run should be at encounter selection: ${startup.phase}`);
    assert(!startup.hasDevControls && !documentTextHasDevMarker(startup.body), 'Production page should have no dev route or fixture controls.');
    await tap(page, '#select-encounter', 'select current ordinary encounter');
    await waitFor(page, `!!document.querySelector('#begin-encounter')`, 'ordinary setup screen');
    await tap(page, '#begin-encounter', 'start ordinary encounter');
    await waitFor(page, `document.querySelector('#status')?.innerText.includes('Your move')`, 'ordinary White turn');
    await tap(page, '#board [data-square="e2"]', 'select legal e-pawn');
    await waitFor(page, `document.querySelector('#board [data-square="e4"]')?.classList.contains('target')`, 'legal e4 target');
    await tap(page, '#board [data-square="e4"]', 'play legal e4');
    await waitFor(page, `document.querySelector('#history')?.innerText.trim().split(' ').filter(Boolean).length === 2 && document.querySelector('#engine-message')?.innerText.includes('Stockfish replied')`, 'legal engine reply and return to White', 30_000);
    const played = await evaluate(page, `({ history: document.querySelector('#history')?.innerText ?? '', status: document.querySelector('#run-live-status')?.innerText ?? '', engine: document.querySelector('#engine-message')?.innerText ?? '', current: document.querySelector('#status')?.innerText ?? '', save: Object.entries(localStorage).flatMap(([key, raw]) => { try { const item = JSON.parse(raw); return item?.run ? [{ key, phase: item.run.phase, turn: item.run.turn, score: item.run.score, encounterIndex: item.run.encounterIndex }] : []; } catch { return []; } }) })`);
    const san = played.history.trim().split(/\s+/);
    assert.equal(san[0], 'e4', `Ordinary player move should appear in SAN history: ${JSON.stringify(played)}`);
    assert.equal(san.length, 2, `Exactly one legal Black engine reply should be committed: ${JSON.stringify(played)}`);
    assert(played.engine.includes('Stockfish replied'), `UI should report the actual local engine reply: ${JSON.stringify(played)}`);
    assert(played.save.some((entry) => entry.phase === 'playing' && entry.turn === 'player' && entry.encounterIndex === 0),
      `Ordinary local save should retain the active encounter after the reply: ${JSON.stringify(played.save)}`);

    if (isolationRecoveryProbe) {
      await page.call('Network.setBypassServiceWorker', { bypass: true });
      // The next navigation deliberately loses COI; ensureAppIsolation must register its scoped worker,
      // spend its one retry, and recover on the following response, which has direct server headers.
      hosted.setRootHeaderPlan([false, true]);
    }
    await page.call('Page.reload', { ignoreCache: reloadIgnoreCache });
    try {
      await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine reinitialization after ordinary reload', 45_000);
    } catch (error) {
      const reloadDiagnostics = await evaluate(page, `((async () => ({ url: location.href, readyState: document.readyState, isolated: crossOriginIsolated, controller: navigator.serviceWorker?.controller?.scriptURL ?? null, registrations: navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).map((item) => ({ scope: item.scope, active: item.active?.state, waiting: item.waiting?.state, installing: item.installing?.state })) : [], reloadKey: sessionStorage.getItem('checkmate.coi.reload.v1'), body: document.body?.innerText?.slice(0,1800) ?? '', frames: [...document.querySelectorAll('iframe')].map((frame) => { try { const doc = frame.contentDocument; return { src: frame.src, complete: doc?.readyState, title: doc?.title, isolated: frame.contentWindow?.crossOriginIsolated, sharedArrayBuffer: typeof frame.contentWindow?.SharedArrayBuffer, stockfish: typeof frame.contentWindow?.Stockfish, body: doc?.body?.innerText?.slice(0,500) }; } catch (cause) { return { src: frame.src, inaccessible: String(cause) }; } }), resources: performance.getEntriesByType('resource').filter((item) => item.name.includes('/engine/') || item.name.endsWith('/engine-host.html')).map((item) => ({ name: item.name, duration: item.duration, transferSize: item.transferSize, responseStatus: item.responseStatus })) }))())`);
      process.stderr.write(`Reload diagnostics: ${JSON.stringify({ isolationServingMode, reloadIgnoreCache, reloadDiagnostics, mainNavigations, documentRequests, appDocuments, serverDocumentRequests: hosted.serverDocumentRequests, runtimeRequests, runtimeResponses, loadingFailures, pageErrors, consoleEvents, targetEvents }, null, 2)}\n`);
      throw error;
    }
    await waitFor(page, `document.querySelector('#history')?.innerText.trim().split(' ').filter(Boolean).length === 2`, 'saved legal move history restored');
    const restored = await evaluate(page, `({ history: document.querySelector('#history')?.innerText ?? '', status: document.querySelector('#run-live-status')?.innerText ?? '', isolated: crossOriginIsolated, controlled: !!navigator.serviceWorker?.controller, controller: navigator.serviceWorker?.controller?.scriptURL ?? null, reloadKey: sessionStorage.getItem('checkmate.coi.reload.v1'), notice: document.querySelector('#save-status')?.innerText ?? '', variantCommandExposed: !!document.querySelector('[data-uci-variant], #variant-selector') })`);
    assert.equal(restored.history.trim(), played.history.trim(), `Production reload should retain the two committed legal moves: ${JSON.stringify(restored)}`);
    assert.equal(restored.isolated, true);
    if (!isolationRecoveryProbe) assert.equal(restored.controlled, !directHeaderMode);
    else assert(!restored.controlled || restored.controller?.includes('/Checkmate-The-Final-Game/coi-serviceworker.js'), `Recovered controller must remain app-scoped: ${JSON.stringify(restored)}`);
    assert.equal(restored.reloadKey, null, 'A successful isolated boot must clear the one-reload retry key.');
    assert(!restored.variantCommandExposed, 'Normal gameplay must not expose a variant selector or test control.');
    assert.equal(pageErrors.length, 0, `Production browser should have no runtime exceptions: ${pageErrors.join(' | ')}`);
    assert.equal(httpErrors.length, 0, `Production resources should have no HTTP errors: ${JSON.stringify(httpErrors)}`);
    process.stdout.write(`${JSON.stringify({ ok: true, build: production, viewport, isolationServingMode, mainNavigations, documentRequests, appDocuments, isolation, variantProbe, played, restored, runtimeResponses, pageErrors, httpErrors }, null, 2)}\n`);
  } finally {
    await page?.close();
    await browser?.close();
    if (chrome?.child && chrome.child.exitCode === null) {
      try { process.kill(-chrome.child.pid, 'SIGTERM'); } catch { chrome.child.kill('SIGTERM'); }
      await Promise.race([new Promise((resolveExit) => chrome.child.once('exit', resolveExit)), pause(2_000)]);
      if (chrome.child.exitCode === null) { try { process.kill(-chrome.child.pid, 'SIGKILL'); } catch { chrome.child.kill('SIGKILL'); } }
    }
    await new Promise((resolveClose) => server?.close(resolveClose));
    await rm(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

function documentTextHasDevMarker(text) {
  return /Development-only|Development live-play fixture|Developer test controls|Consumable QA Bench/.test(text);
}

main().catch((error) => {
  process.stderr.write(`${error.stack ?? error}\n`);
  process.exitCode = 1;
});
