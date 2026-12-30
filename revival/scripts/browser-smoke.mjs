import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer as createViteServer } from 'vite';

const root = process.cwd();
const chromium = process.env.CHROMIUM_BIN ?? '/usr/bin/chromium';
const appBase = '/Checkmate-The-Final-Game/';
const viewport = { width: 390, height: 844, deviceScaleFactor: 1, mobile: true };
const pause = (ms) => new Promise((resolvePause) => setTimeout(resolvePause, ms));

async function freePort() {
  const listener = createServer();
  await new Promise((resolveListen, rejectListen) => listener.once('error', rejectListen).listen(0, '127.0.0.1', resolveListen));
  const { port } = listener.address();
  await new Promise((resolveClose, rejectClose) => listener.close((error) => error ? rejectClose(error) : resolveClose()));
  return port;
}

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

function cdpErrorText(details) {
  return details?.exception?.description ?? details?.text ?? JSON.stringify(details);
}

async function evaluate(cdp, expression) {
  const response = await cdp.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw new Error(`Browser expression failed: ${cdpErrorText(response.exceptionDetails)}`);
  return response.result?.value;
}

function selectorExpr(selector) { return JSON.stringify(selector); }

async function waitFor(cdp, expression, description, timeoutMs = 25_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  let lastValue;
  while (Date.now() < deadline) {
    try {
      lastValue = await evaluate(cdp, expression);
      if (lastValue) return lastValue;
    } catch (error) { lastError = error; }
    await pause(100);
  }
  const body = await evaluate(cdp, 'document.body?.innerText?.slice(0,1200) ?? "no document body"').catch(() => 'document context unavailable');
  throw new Error(`Timed out waiting for ${description}${lastError ? `: ${lastError.message}` : ''}; last=${JSON.stringify(lastValue)}; body=${JSON.stringify(body)}`);
}

async function reloadAndWaitForLoad(cdp, description, timeoutMs = 35_000) {
  const before = await cdp.call('Page.getFrameTree');
  const mainFrame = before.frameTree.frame;
  const navigated = new Promise((resolveNavigation) => cdp.on('Page.frameNavigated', ({ frame }) => {
    if (frame.id === mainFrame.id && frame.loaderId && frame.loaderId !== mainFrame.loaderId && frame.url === mainFrame.url) resolveNavigation(frame);
  }));
  await cdp.call('Page.reload', { ignoreCache: false });
  await Promise.race([
    navigated,
    pause(timeoutMs).then(() => { throw new Error(`Timed out waiting for browser reload: ${description}`); }),
  ]);
}

async function tapElement(cdp, elementExpression, label) {
  const prepared = await evaluate(cdp, `(() => {
    const element = (${elementExpression});
    if (!element) return { error: 'missing element' };
    element.scrollIntoView({ block: 'center', inline: 'center' });
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return { error: element.disabled ? 'disabled element' : '', visible: rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none', x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width, height: rect.height };
  })()`);
  assert.equal(prepared.error, '', `${label} must be enabled`);
  assert.equal(prepared.visible, true, `${label} must be visible`);
  assert(prepared.x >= 0 && prepared.x < viewport.width && prepared.y >= 0 && prepared.y < viewport.height,
    `${label} touch point must be within the phone viewport: ${JSON.stringify(prepared)}`);
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, x: prepared.x, y: prepared.y, radiusX: 2, radiusY: 2, force: 1 }] });
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await pause(45);
}

async function tapSelector(cdp, selector, label = selector) {
  await tapElement(cdp, `document.querySelector(${selectorExpr(selector)})`, label);
}

async function tapButtonInTextCard(cdp, cardSelector, text, buttonText, label) {
  const expression = `Array.from(document.querySelectorAll(${selectorExpr(cardSelector)})).find((card) => card.innerText.includes(${JSON.stringify(text)}))?.querySelectorAll('button') && Array.from(Array.from(document.querySelectorAll(${selectorExpr(cardSelector)})).find((card) => card.innerText.includes(${JSON.stringify(text)})).querySelectorAll('button')).find((button) => button.innerText.trim().startsWith(${JSON.stringify(buttonText)}))`;
  await tapElement(cdp, expression, label);
}

async function setSelect(cdp, selector, value, label) {
  const result = await evaluate(cdp, `(() => {
    const select = document.querySelector(${selectorExpr(selector)});
    if (!select) return 'missing select';
    if (!Array.from(select.options).some((option) => option.value === ${JSON.stringify(value)})) return 'missing option';
    select.value = ${JSON.stringify(value)};
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return select.value;
  })()`);
  assert.equal(result, value, `${label} should accept the selected option`);
}

async function assertPhoneLayout(cdp, checkpoint) {
  const layout = await evaluate(cdp, `(() => ({
    innerWidth: window.innerWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    title: document.title,
    transition: document.querySelector('#transition-title')?.innerText ?? '',
    handVisible: !!document.querySelector('#consumable-hand') && !document.querySelector('#consumable-hand').hidden,
    masterVisible: !!document.querySelector('#master-card-panel') && !document.querySelector('#master-card-panel').hidden,
  }))()`);
  assert.equal(layout.innerWidth, viewport.width, `${checkpoint}: mobile CSS viewport width`);
  assert(layout.scrollWidth <= layout.clientWidth + 1, `${checkpoint}: document horizontal overflow (${JSON.stringify(layout)})`);
  assert(layout.bodyScrollWidth <= layout.clientWidth + 1, `${checkpoint}: body horizontal overflow (${JSON.stringify(layout)})`);
  return layout;
}

async function startDevServer(port) {
  const availablePort = port || await freePort();
  const server = await createViteServer({
    root,
    configFile: false,
    base: appBase,
    logLevel: 'error',
    server: {
      host: '127.0.0.1', port: availablePort, strictPort: true,
      headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
    },
  });
  await server.listen();
  const address = server.httpServer.address();
  assert(address && typeof address === 'object', 'Vite should expose its local dev-server address.');
  const url = `http://127.0.0.1:${address.port}${appBase}`;
  const response = await fetch(url);
  assert(response.ok, `Local Vite app should respond at ${url}: HTTP ${response.status}`);
  const mainModule = await fetch(new URL('src/main.js', url));
  assert(mainModule.ok && (mainModule.headers.get('content-type') ?? '').includes('javascript'),
    `Vite should compile the app entry module before Chromium starts: HTTP ${mainModule.status}`);
  await mainModule.text();
  return { server, url };
}

async function launchChromium(profileDir) {
  const child = spawn(chromium, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
    '--remote-allow-origins=*', `--user-data-dir=${profileDir}`,
    `--window-size=${viewport.width},${viewport.height}`, '--force-device-scale-factor=1',
    '--touch-events=enabled', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
  let output = '';
  let endpointResolve;
  const endpointPromise = new Promise((resolveEndpoint) => { endpointResolve = resolveEndpoint; });
  child.stderr.on('data', (chunk) => {
    output += String(chunk);
    const match = output.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[^\s]+)/);
    if (match) endpointResolve(match[1]);
  });
  const endpoint = await Promise.race([
    endpointPromise,
    pause(15_000).then(() => { throw new Error(`Headless Chromium did not expose CDP; ${output || 'no startup output'}`); }),
  ]);
  const port = Number(new URL(endpoint).port);
  return { child, endpoint, port, output: () => output };
}

async function browserTarget(browser, debugPort) {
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

async function configurePage(page) {
  const pageErrors = [];
  const httpErrors = [];
  page.on('Runtime.exceptionThrown', (event) => pageErrors.push(cdpErrorText(event.exceptionDetails)));
  await page.call('Runtime.enable');
  await page.call('Page.enable');
  await page.call('Network.enable');
  await page.call('Network.setBypassServiceWorker', { bypass: false });
  page.on('Network.responseReceived', (event) => {
    if (event.response.status >= 400 && !event.response.url.endsWith('/favicon.ico')) httpErrors.push({ status: event.response.status, url: event.response.url });
  });
  await page.call('Emulation.setDeviceMetricsOverride', viewport);
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  return { pageErrors, httpErrors };
}

async function instrumentTouches(page) {
  await evaluate(page, `(() => {
    window.__browserSmokeTouches = [];
    document.addEventListener('pointerdown', (event) => window.__browserSmokeTouches.push({ type: event.pointerType, target: event.target?.closest?.('button,summary,select')?.outerHTML?.slice(0,180) ?? event.target?.tagName }), true);
    return true;
  })()`);
}

async function verifyVisibleTouch(page) {
  const touches = await evaluate(page, 'window.__browserSmokeTouches ?? []');
  assert(touches.some((touch) => touch.type === 'touch'), `Expected real touch pointer events; observed ${JSON.stringify(touches.slice(-6))}`);
}

async function verifyLiveCycle(page, appUrl) {
  await page.call('Page.navigate', { url: appUrl });
  await waitFor(page, `document.readyState === 'complete'`, 'temporary profile root document before fixture');
  const preNavigationStorage = await evaluate(page, `Object.entries(localStorage).map(([key, raw]) => ({ key, raw }))`);
  await evaluate(page, 'localStorage.clear()');
  await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `window.__checkmateDocStart = { url: location.href, storage: Object.entries(localStorage).map(([key, raw]) => ({ key, raw })) };` });
  await page.call('Page.navigate', { url: `${appUrl}?dev-live-play` });
  await waitFor(page, `document.body.innerText.includes('Choose your next encounter')`, 'fixture encounter selection');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'isolated engine readiness', 35_000);
  const afterFixtureHydration = await evaluate(page, `({ url: location.href, docStart: window.__checkmateDocStart ?? null, storage: Object.entries(localStorage).map(([key, raw]) => ({ key, raw })) })`);
  await instrumentTouches(page);
  let layout = await assertPhoneLayout(page, 'fixture selection');
  await tapSelector(page, '#select-encounter', 'select encounter setup');
  await waitFor(page, `!!document.querySelector('.prep-board')`, 'setup board');
  layout = await assertPhoneLayout(page, 'pre-match setup');

  await setSelect(page, '[aria-label="Target for Chaturanga: The Princess"]', 'white:b:f1', 'Princess target');
  await tapElement(page, `Array.from(document.querySelectorAll('.hand-card')).find((card) => card.innerText.includes('Chaturanga: The Princess'))?.querySelector('button')`, 'use Princess');
  await setSelect(page, '[aria-label="Target for Cards of Chess: Deja Vu"]', 'white:b:f1', 'Deja Vu target');
  await tapElement(page, `Array.from(document.querySelectorAll('.hand-card')).find((card) => card.innerText.includes('Cards of Chess: Deja Vu'))?.querySelector('button')`, 'use Deja Vu');
  const pieceTooltip = await evaluate(page, `document.querySelector('[data-prep-square="f1"]')?.title ?? ''`);
  assert(pieceTooltip.includes('Glass') && pieceTooltip.includes('Red Head'), `Setup piece tooltip should expose both applied modifiers; received ${pieceTooltip}`);
  await tapSelector(page, '[data-prep-square="f1"]', 'select bishop on f1');
  await tapSelector(page, '[data-prep-square="b3"]', 'move bishop to b3');
  const movedPiece = await evaluate(page, `document.querySelector('[data-prep-square="b3"]')?.getAttribute('aria-label') ?? ''`);
  assert(movedPiece.includes('white:b:f1') && movedPiece.includes('Glass') && movedPiece.includes('Red Head'), `Legal setup interaction should preserve the selected identity/modifiers: ${movedPiece}`);
  await tapSelector(page, '#begin-encounter', 'begin encounter');
  await waitFor(page, `document.querySelector('#run-live-status')?.innerText.includes('You play White') || document.querySelector('#run-live-status')?.innerText.includes('Make a legal checking move') || document.querySelector('#run-check-text')?.innerText.includes('Checks remaining')`, 'encounter board');
  await waitFor(page, `!document.querySelector('#board [data-square="b3"]')?.disabled`, 'human turn enabled');
  await assertPhoneLayout(page, 'active encounter');

  await tapSelector(page, '#board [data-square="b3"]', 'select bishop on b3');
  const legalTargets = await evaluate(page, `Array.from(document.querySelectorAll('#board .square.target')).map((node) => node.dataset.square)`);
  assert(legalTargets.includes('f7'), `Bxf7 should be exposed as a legal checking destination on mobile; targets were ${legalTargets}`);
  await tapSelector(page, '#board [data-square="f7"]', 'play legal Bxf7 check');
  await waitFor(page, `!!document.querySelector('#cashout-continue')`, 'actual scored cash-out after engine reply', 25_000);
  const scored = await evaluate(page, `({ score: document.querySelector('#run-progress-text')?.innerText ?? '', checks: document.querySelector('#run-check-text')?.innerText ?? '', breakdown: document.querySelector('#run-breakdown')?.innerText ?? '', history: document.querySelector('#history')?.innerText ?? '' })`);
  assert(scored.score.includes('138 of 100'), `Expected the deterministic checking score; got ${JSON.stringify(scored)}`);
  assert(scored.checks.includes('3 of 4'), `Expected one spent check opportunity; got ${scored.checks}`);
  assert(scored.history.includes('Bxf7+'), `Expected actual legal SAN and engine reply; got ${scored.history}`);
  layout = await assertPhoneLayout(page, 'cash-out');
  await tapSelector(page, '#cashout-continue', 'collect cash-out');
  await waitFor(page, `!!document.querySelector('#shop-heading')`, 'market after cash-out');
  await assertPhoneLayout(page, 'market');
  await tapButtonInTextCard(page, '.market-tile', 'Captured Spoils', 'Select item', 'select Captured Spoils');
  await tapElement(page, `Array.from(document.querySelectorAll('.market-tile')).find((card) => card.innerText.includes('Captured Spoils'))?.querySelector('button[id^="buy-"]')`, 'buy Captured Spoils');
  await waitFor(page, `document.querySelector('#shop-heading')?.innerText.includes('Chess Market')`, 'completed Master Card transaction');
  const ownedMasterCard = await evaluate(page, `document.querySelector('.market-collection')?.innerText.includes('Captured Spoils') ?? false`);
  assert.equal(ownedMasterCard, true, 'Purchased Master Card should appear in the shop collection.');

  await tapButtonInTextCard(page, '.market-tile', 'Normal Chaturanga Pack', 'Select pack', 'select Normal Chaturanga Pack');
  await tapElement(page, `Array.from(document.querySelectorAll('.market-tile')).find((card) => card.innerText.includes('Normal Chaturanga Pack'))?.querySelector('button[id^="buy-pack-"]')`, 'open Chaturanga pack');
  await waitFor(page, `!!document.querySelector('#pack-heading') && !!document.querySelector('#pack-confirm')`, 'pack reveal and choice');
  await assertPhoneLayout(page, 'pack choices');
  const princessChoice = await evaluate(page, `Array.from(document.querySelectorAll('#run-transition-screen button')).find((button) => button.innerText.trim() === 'Select Chaturanga: The Princess')?.id ?? ''`);
  assert(princessChoice, 'Deterministic Chaturanga pack should reveal The Princess.');
  await tapSelector(page, `#${princessChoice}`, 'select The Princess pack choice');
  await tapSelector(page, '#pack-confirm', 'confirm pack choice');
  await waitFor(page, `!!document.querySelector('#shop-heading') && document.querySelector('#consumable-hand')?.innerText.includes('The Princess')`, 'return from pack with selected card held');
  layout = await assertPhoneLayout(page, 'shop after pack selection');
  await verifyVisibleTouch(page);
  const beforeReloadStorage = await evaluate(page, `Object.entries(localStorage).map(([key, raw]) => ({ key, raw }))`);
  const savedBeforeReload = await evaluate(page, `Object.entries(localStorage).flatMap(([key, raw]) => {
    try {
      const value = JSON.parse(raw); const run = value?.run;
      return run ? [{ key, schema: value.schema, phase: run.phase, encounterIndex: run.encounterIndex, score: run.score, cash: run.cash, consumables: run.consumables, heldConsumableIds: run.heldConsumableIds, masterCards: run.masterCards?.map((card) => card.cardId), offers: run.offers?.map((offer) => ({ id: offer.id, kind: offer.kind, cardId: offer.cardId, consumable: offer.consumable })), purchasedThisShop: run.purchasedThisShop, packSlots: run.packSlots?.map((slot) => ({ family: slot.family, status: slot.status })) }] : [];
    } catch { return []; }
  })`);
  assert(savedBeforeReload.some((saved) => saved.phase === 'shop' && saved.masterCards?.includes('captured-spoils') && saved.consumables?.includes('Chaturanga: The Princess')),
    `The ordinary save should contain the committed shop and pack state before reload: ${JSON.stringify(savedBeforeReload)}`);
  const expectedReload = savedBeforeReload.find((saved) => saved.phase === 'shop' && saved.masterCards?.includes('captured-spoils') && saved.consumables?.includes('Chaturanga: The Princess'));
  assert(expectedReload, `The saved shop snapshot must be unambiguous before reload: ${JSON.stringify(savedBeforeReload)}`);
  const { key: _saveKey, schema: _schema, ...expectedReloadState } = expectedReload;

  await reloadAndWaitForLoad(page, 'Distributor shop save');
  let afterReloadHydration;
  try {
    await waitFor(page, `(() => {
      const screen = document.querySelector('#run-transition-screen');
      const heading = document.querySelector('#shop-heading');
      const saved = Object.values(localStorage).map((raw) => { try { return JSON.parse(raw)?.run ?? null; } catch { return null; } }).find((run) => run?.phase === 'shop');
      return !!screen && !screen.hidden && !!heading
        && !!saved && saved.phase === 'shop' && saved.consumables?.includes('Chaturanga: The Princess')
        && saved.masterCards?.some((card) => card.cardId === 'captured-spoils')
        && document.querySelector('#consumable-hand')?.innerText.includes('The Princess');
    })()`, 'rendered saved shop, inventory and phase after reload', 35_000);
  } catch (error) {
    afterReloadHydration = await evaluate(page, `((async () => {
      const savedModule = await import(new URL('src/roguelike/save.ts', location.href).href).catch(() => null);
      const docStart = window.__checkmateDocStart ?? null;
      const validation = savedModule && docStart ? savedModule.readStoredSave((key) => docStart.storage.find((item) => item.key === key)?.raw ?? null) : null;
      return { url: location.href, readyState: document.readyState, docStart, validation: validation ? { kind: validation.kind, reason: validation.kind === 'invalid' ? validation.reason : undefined, schema: validation.kind === 'valid' ? validation.value.schema : undefined, phase: validation.kind === 'valid' ? validation.value.run.phase : undefined, encounterIndex: validation.kind === 'valid' ? validation.value.run.encounterIndex : undefined } : null, currentStorage: Object.entries(localStorage).map(([key, raw]) => ({ key, raw })), rendered: { shopHeading: document.querySelector('#shop-heading')?.innerText ?? null, transitionHidden: document.querySelector('#run-transition-screen')?.hidden ?? null, cash: document.querySelector('.market-cash')?.innerText ?? null, hand: document.querySelector('#consumable-hand')?.innerText ?? null, phaseText: document.querySelector('#run-live-status')?.innerText ?? null }, engineReady: document.body.innerText.includes('Local Fairy-Stockfish is ready.') };
    })())`);
    const trace = { preNavigationStorage, afterFixtureHydration, beforeReloadStorage, savedBeforeReload, afterReloadHydration };
    const tracePath = join(tmpdir(), 'checkmate-dev-pack-reload-trace.json');
    await writeFile(tracePath, JSON.stringify(trace, null, 2));
    const summarize = (items) => items.map(({ key, raw }) => {
      try { const value = JSON.parse(raw); const run = value?.run; return { key, schema: value?.schema, phase: run?.phase, encounterIndex: run?.encounterIndex, score: run?.score, cash: run?.cash, consumables: run?.consumables, masterCards: run?.masterCards?.map((card) => card.cardId), offers: run?.offers?.map((offer) => offer.id), packSlots: run?.packSlots?.map((slot) => ({ family: slot.family, status: slot.status, choice: slot.choice })) }; }
      catch { return { key, rawLength: raw.length }; }
    });
    throw new Error(`${error.message}; devPackReloadTrace=${tracePath}; compact=${JSON.stringify({ afterFixtureHydration: { url: afterFixtureHydration.url, docStart: afterFixtureHydration.docStart, storage: summarize(afterFixtureHydration.storage) }, beforeReloadStorage: summarize(beforeReloadStorage), savedBeforeReload, afterReloadHydration: { ...afterReloadHydration, currentStorage: summarize(afterReloadHydration.currentStorage) } })}`);
  }
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'isolated engine readiness after shop restoration', 35_000);
  await instrumentTouches(page);
  const restored = await evaluate(page, `(() => {
    const screen = document.querySelector('#run-transition-screen');
    const heading = document.querySelector('#shop-heading');
    const saved = Object.values(localStorage).map((raw) => { try { return JSON.parse(raw)?.run ?? null; } catch { return null; } }).find((run) => run?.phase === 'shop');
    return {
      transitionVisible: !!screen && !screen.hidden,
      transition: screen?.innerText?.slice(0,800) ?? '',
      shop: !!heading && !!screen && !screen.hidden && heading.getBoundingClientRect().width > 0,
      owned: !!screen && !screen.hidden && screen.innerText.includes('Captured Spoils'),
      hand: document.querySelector('#consumable-hand')?.innerText ?? '',
      engineReady: document.body.innerText.includes('Local Fairy-Stockfish is ready.'),
      saved: saved ? { phase: saved.phase, encounterIndex: saved.encounterIndex, score: saved.score, cash: saved.cash, consumables: saved.consumables, heldConsumableIds: saved.heldConsumableIds, masterCards: saved.masterCards?.map((card) => card.cardId), offers: saved.offers?.map((offer) => ({ id: offer.id, kind: offer.kind, cardId: offer.cardId, consumable: offer.consumable })), purchasedThisShop: saved.purchasedThisShop, packSlots: saved.packSlots?.map((slot) => ({ family: slot.family, status: slot.status })) } : null,
    };
  })()`);
  assert(restored.shop && restored.owned && restored.hand.includes('The Princess') && restored.engineReady,
    `Reload should render the saved shop, selected pack item and ready engine: ${JSON.stringify({ expectedReload, restored })}`);
  assert.deepEqual(restored.saved, expectedReloadState, `Reload should preserve exact saved phase, inventory, cash, offers, purchase identities and pack state.`);
  await assertPhoneLayout(page, 'restored market');
  await tapSelector(page, '#leave-shop', 'leave shop for next encounter');
  await waitFor(page, `document.querySelector('#transition-title')?.innerText.includes('Choose your next encounter')`, 'next encounter selection');
  const next = await evaluate(page, `document.body.innerText.includes('Your Enemy') && document.body.innerText.includes('ANTE 1 · ENCOUNTER 2 / 24')`);
  assert.equal(next, true, 'Leaving the saved shop should advance to the next encounter.');
  await assertPhoneLayout(page, 'next encounter');
  await verifyVisibleTouch(page);
  return { scored, savedBeforeReload, restored, nextEncounter: next, mobileLayout: layout };
}

async function verifyMobileInventory(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-live-inventory` });
  await waitFor(page, `document.querySelector('#master-card-list .owned-master-card') && document.querySelector('#consumable-hand .hand-card')`, 'mobile inventory fixture');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for inventory fixture', 35_000);
  await instrumentTouches(page);
  const layout = await assertPhoneLayout(page, 'inventory fixture');
  const before = await evaluate(page, `({ cards: Array.from(document.querySelectorAll('#master-card-list .owned-master-card h3')).map((node) => node.innerText), hand: document.querySelector('#consumable-hand')?.getBoundingClientRect().toJSON(), panel: document.querySelector('#master-card-panel')?.getBoundingClientRect().toJSON(), board: document.querySelector('#board')?.getBoundingClientRect().toJSON(), viewport: { width: innerWidth, height: innerHeight } })`);
  assert.equal(before.cards.length, 3, `Inventory fixture should show three ordered Master Cards: ${JSON.stringify(before)}`);
  assert(before.hand && before.panel && before.board, 'Held consumables, the board and the Master Card list must all be visible at phone size.');
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  assert(!overlaps(before.hand, before.panel) && !overlaps(before.hand, before.board) && !overlaps(before.board, before.panel),
    `Phone-sized hand, board and Master Card panels should not overlap: ${JSON.stringify(before)}`);

  await tapElement(page, `document.querySelector('#consumable-hand .hand-inspect summary')`, 'open held-card effect details');
  const details = await evaluate(page, `({ open: document.querySelector('#consumable-hand .hand-inspect')?.open ?? false, text: document.querySelector('#consumable-hand .hand-inspect-content')?.innerText ?? '' })`);
  assert(details.open && details.text.includes('When:') && details.text.includes('Limits:'), `Tap should expose readable consumable details: ${JSON.stringify(details)}`);

  const firstName = await evaluate(page, `document.querySelector('#master-card-list .owned-master-card h3')?.innerText.split(' · trigger ')[0] ?? ''`);
  assert(firstName, 'The first Master Card should have an ordered trigger label.');
  await tapSelector(page, `#master-card-list [aria-label=${JSON.stringify(`Move later in trigger order: ${firstName}`)}]`, `move ${firstName} later in trigger order`);
  const after = await evaluate(page, `Array.from(document.querySelectorAll('#master-card-list .owned-master-card h3')).map((node) => node.innerText)`);
  assert(after[0] !== firstName && after[1]?.startsWith(firstName), `Touch reorder should move the first Master Card one slot later: ${JSON.stringify({ before: before.cards, after })}`);
  await assertPhoneLayout(page, 'reordered Master Cards');
  await verifyVisibleTouch(page);
  return { cardsBefore: before.cards, cardsAfter: after, hand: before.hand, board: before.board, panel: before.panel, viewport: layout };
}

async function verifyAnteTicketShop(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-ticket-shop-save` });
  await waitFor(page, `!!document.querySelector('.ante-ticket [data-ticket-id] button')`, 'protected ante Ticket offer');
  const before = await evaluate(page, `({ card: document.querySelector('.ante-ticket [data-ticket-id]')?.innerText ?? '', id: document.querySelector('.ante-ticket [data-ticket-id]')?.dataset.ticketId ?? '', button: document.querySelector('.ante-ticket button')?.id ?? '', cash: document.querySelector('.market-cash')?.innerText ?? '', ordinaryIds: Array.from(document.querySelectorAll('.market-regular-shelf .market-card')).map((card) => card.innerText), keys: Object.keys(localStorage) })`);
  assert(before.id === 'distributor' && before.card.includes('Ante 2 Ticket') && before.card.includes('Friend and Enemy shops for Ante 2') && before.card.includes('$10') && before.keys.length === 1, `The generated Ante 2 Ticket should be an actual clickable protected offer in the isolated saved-run fixture: ${JSON.stringify(before)}`);
  const cashValue = (label) => Number(String(label).replace(/[^0-9.-]/g, ''));
  const initialSaved = await evaluate(page, `Object.values(localStorage).map((raw) => JSON.parse(raw)).find((value) => value?.run)?.run ?? null`);
  assert(initialSaved?.phase === 'shop' && initialSaved.offers.length === 2 && initialSaved.cash === cashValue(before.cash),
    `The first protected shop should be saved with its original offer count and bankroll: ${JSON.stringify(initialSaved)}`);
  await tapSelector(page, `#${before.button}`, 'purchase protected ante Ticket');
  await waitFor(page, `document.querySelector('.ante-ticket button')?.disabled === true`, 'purchased Ticket remains visible and sold');
  const bought = await evaluate(page, `({ card: document.querySelector('.ante-ticket [data-ticket-id]')?.innerText ?? '', id: document.querySelector('.ante-ticket [data-ticket-id]')?.dataset.ticketId ?? '', cash: document.querySelector('.market-cash')?.innerText ?? '', ordinaryIds: Array.from(document.querySelectorAll('.market-regular-shelf .market-card')).map((card) => card.innerText), vacant: Array.from(document.querySelectorAll('.market-empty-slot')).some((slot) => slot.innerText.includes('New Ticket shop slot')), saved: Object.values(localStorage).map((raw) => JSON.parse(raw)).find((value) => value?.run)?.run ?? null, message: document.querySelector('#shop-heading')?.parentElement?.innerText ?? '' })`);
  assert.equal(bought.id, before.id, 'Ticket identity should remain stable after purchase.');
  assert(cashValue(bought.cash) === cashValue(before.cash) - 10 && bought.vacant && JSON.stringify(bought.ordinaryIds) === JSON.stringify(before.ordinaryIds), `Ticket purchase should charge its fixed $10 once and keep the sold offer visible: ${JSON.stringify({ before, bought })}`);
  assert(bought.saved?.ticketsOwned.includes('distributor') && bought.saved.offers.length === 2 && bought.saved.cash === cashValue(before.cash) - 10,
    `The sold Ticket and the existing two-offer shop should be saved together before reroll: ${JSON.stringify(bought.saved)}`);
  await tapSelector(page, '#shop-reroll', 'reroll ordinary offers without rerolling Ticket');
  const rerolled = await evaluate(page, `({ id: document.querySelector('.ante-ticket [data-ticket-id]')?.dataset.ticketId ?? '', disabled: document.querySelector('.ante-ticket button')?.disabled ?? false, cash: document.querySelector('.market-cash')?.innerText ?? '', slots: document.querySelectorAll('.market-regular-shelf .market-offers > *').length, vacant: Array.from(document.querySelectorAll('.market-empty-slot')).some((slot) => slot.innerText.includes('New Ticket shop slot')), saved: Object.values(localStorage).map((raw) => JSON.parse(raw)).find((value) => value?.run)?.run ?? null })`);
  assert.equal(rerolled.id, before.id, 'Ordinary reroll must preserve the protected Ticket identity.');
  assert.equal(rerolled.disabled, true, 'A sold Ticket must not become purchasable again after ordinary reroll.');
  assert.equal(rerolled.slots, 3, 'Distributor should add only its new ordinary offer slot on the next reroll.');
  assert.equal(rerolled.vacant, false, 'The ordinary reroll should fill the newly added shop slot.');
  assert(cashValue(rerolled.cash) < bought.saved.cash, `The ordinary reroll should apply its own price after the Ticket purchase: ${JSON.stringify({ bought: bought.saved, rerolled })}`);
  assert.equal(rerolled.saved?.offers.length, 3, `The expanded three-offer state should be serialized after reroll: ${JSON.stringify(rerolled.saved)}`);
  assert.equal(rerolled.saved?.cash, cashValue(rerolled.cash), `The saved bankroll should include the ticket and reroll transactions: ${JSON.stringify(rerolled.saved)}`);

  await reloadAndWaitForLoad(page, 'expanded Distributor shop reload');
  await waitFor(page, `document.readyState === 'complete' && document.querySelector('#run-transition-screen') && !document.querySelector('#run-transition-screen').hidden && document.querySelector('#shop-heading') && document.querySelectorAll('.market-regular-shelf .market-offers > *').length === 3 && document.querySelector('#shop-reroll')`, 'expanded Distributor shop restored after browser reload');
  const restored = await evaluate(page, `(() => { const saved = Object.values(localStorage).map((raw) => JSON.parse(raw)).find((value) => value?.run)?.run; return { transitionVisible: !!document.querySelector('#run-transition-screen') && !document.querySelector('#run-transition-screen').hidden, invalid: document.body.innerText.includes('Save data failed validation'), ticket: document.querySelector('.ante-ticket [data-ticket-id]')?.dataset.ticketId ?? '', disabled: document.querySelector('.ante-ticket button')?.disabled ?? false, offers: Array.from(document.querySelectorAll('.market-regular-shelf .market-card')).map((card) => card.innerText), cash: document.querySelector('.market-cash')?.innerText ?? '', saved: saved ? { phase: saved.phase, offers: saved.offers.length, cash: saved.cash, ticketsOwned: saved.ticketsOwned } : null }; })()`);
  assert(restored.transitionVisible && !restored.invalid && restored.ticket === 'distributor' && restored.disabled,
    `The real app reload should restore the sold Ticket without treating the save as invalid: ${JSON.stringify(restored)}`);
  assert.equal(restored.offers.length, 3, `The rerolled expanded shop should still show three offers after reload: ${JSON.stringify(restored)}`);
  assert(cashValue(restored.cash) === restored.saved?.cash && restored.saved.ticketsOwned.includes('distributor'),
    `Reload should preserve Ticket ownership and exact remaining cash: ${JSON.stringify(restored)}`);
  await assertPhoneLayout(page, 'restored expanded Ticket shop at 390×844');
  await page.call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const desktop = await evaluate(page, `({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, slots: document.querySelectorAll('.market-regular-shelf .market-offers > *').length })`);
  assert.equal(desktop.width, 1280);
  assert(desktop.scrollWidth <= desktop.width + 1 && desktop.slots === 3, `Desktop restored shop should remain visible without horizontal overflow: ${JSON.stringify(desktop)}`);
  await page.call('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: true });
  return { before, bought, rerolled, restored, desktop };
}

async function verifyBossCashoutStatus(page, appUrl) {
  await evaluate(page, 'localStorage.clear()');
  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-boss-cashout` });
  await waitFor(page, `document.querySelector('#cashout-continue') && document.querySelector('#run-live-status')`, 'post-Boss cashout status fixture');
  const result = await evaluate(page, `(() => { const link = document.querySelector('.engine-settings a'); const style = link ? getComputedStyle(link) : null; return { status: document.querySelector('#run-live-status')?.innerText ?? '', link: link?.innerText ?? '', color: style?.color ?? '', underline: style?.textDecorationLine ?? '' }; })()`);
  const status = result.status;
  assert(!/special modifiers|The Crusader|The Inquisition/.test(status), `A completed Boss rule should not linger in the shop status: ${status}`);
  assert(!/waiting for Stockfish/i.test(status), `Cash-out should not say it is waiting for the engine: ${status}`);
  assert(result.link.includes('Remove this app') && result.color === 'rgb(255, 241, 184)' && result.underline.includes('underline'),
    `The isolation-worker recovery link should be visibly high-contrast and underlined: ${JSON.stringify(result)}`);
  return result;
}

async function verifyTaunterPunisher(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-taunter-check` });
  await waitFor(page, `document.querySelector('#run-live-status')?.innerText.includes('The Taunter') && document.querySelector('#board [data-square="a1"]')`, 'isolated Taunter live-check fixture');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for Taunter fixture', 35_000);
  await instrumentTouches(page);
  const initial = await evaluate(page, `({ status: document.querySelector('#run-live-status')?.innerText ?? '', keys: Object.keys(localStorage), check: document.querySelector('#run-check-text')?.innerText ?? '' })`);
  assert.equal(initial.keys.length, 0, `Taunter fixture must not access a player save: ${JSON.stringify(initial)}`);
  assert(initial.status.includes('The Taunter') && initial.status.includes('floor of 1'), `Live Boss rule should be visible before play: ${initial.status}`);
  await tapSelector(page, '#board [data-square="a1"]', 'select Taunter fixture Rook');
  const targets = await evaluate(page, `Array.from(document.querySelectorAll('#board .square.target')).map((node) => node.dataset.square)`);
  assert(targets.includes('e1'), `A legal checking Rook move should be available: ${targets}`);
  await tapSelector(page, '#board [data-square="e1"]', 'play actual Taunter Rook check');
  await waitFor(page, `document.querySelector('#history')?.innerText.includes('Re1+') && document.querySelector('#run-breakdown')?.innerText.includes('Direct Check') && document.body.innerText.includes('Stockfish replied')`, 'actual Taunter score and engine reply', 25_000);
  const taunterAfter = await evaluate(page, `({ history: document.querySelector('#history')?.innerText ?? '', breakdown: document.querySelector('#run-breakdown')?.innerText ?? '', checks: document.querySelector('#run-check-text')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert(taunterAfter.history.includes('Re1+') && taunterAfter.checks.includes('3 of 4'), `Taunter should use the actual score path and spend one check: ${JSON.stringify(taunterAfter)}`);
  assert.equal(taunterAfter.keys.length, 0, 'Taunter fixture must remain nonpersistent');

  await page.call('Page.navigate', { url: `${appUrl}?dev-full-game-test` });
  await waitFor(page, `!!document.querySelector('#dev-full-test-command')`, 'isolated dev console for Punisher');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for Punisher', 35_000);
  const command = async (text) => evaluate(page, `(() => { const input = document.querySelector('#dev-full-test-command'); if (!input) return ''; input.value = ${JSON.stringify(text)}; input.closest('form')?.requestSubmit(); return document.querySelector('.dev-full-test-console [role="status"]')?.innerText ?? ''; })()`);
  const jumped = await command('jump boss the-punisher');
  assert(jumped.includes('regular Ante 1') && jumped.includes('normal encounter setup'), `Punisher jump should use normal regular-Boss setup: ${jumped}`);
  await waitFor(page, `document.querySelector('#engine-strength')?.innerText.includes('Requested target 3200') && document.querySelector('#board [data-square="e2"]')`, 'first Punisher strength display');
  const cycleResults = [];
  for (let reply = 0; reply < 3; reply++) {
    if (reply === 0) {
      await tapSelector(page, '#board [data-square="e2"]', 'select Pawn for Punisher legal move');
      await tapSelector(page, '#board [data-square="e4"]', 'play e4 against Punisher');
    } else {
      const sources = await evaluate(page, `Array.from(document.querySelectorAll('#board .square')).filter((node) => !node.disabled && (node.getAttribute('aria-label') ?? '').includes('White')).map((node) => node.dataset.square)`);
      let source = '';
      let destination = '';
      for (const candidate of sources) {
        await tapSelector(page, `#board [data-square="${candidate}"]`, `inspect legal White piece ${candidate} before Punisher reply ${reply + 1}`);
        destination = await evaluate(page, `document.querySelector('#board .square.target')?.dataset.square ?? ''`);
        if (destination) { source = candidate; break; }
      }
      assert(source && destination, `Punisher turn ${reply + 1} must expose at least one legal White move from ${JSON.stringify(sources)}`);
      await tapSelector(page, `#board [data-square="${destination}"]`, `play legal White move before Punisher reply ${reply + 1}`);
    }
    await waitFor(page, `document.body.innerText.includes('Stockfish replied') && document.querySelector('#history')?.innerText.trim().split(/\\s+/).length >= ${(reply + 1) * 2}`, `actual Punisher Black reply ${reply + 1}`, 25_000);
    const state = await evaluate(page, `({ history: document.querySelector('#history')?.innerText ?? '', strength: document.querySelector('#engine-strength')?.innerText ?? '', status: document.querySelector('#run-live-status')?.innerText ?? '', keys: Object.keys(localStorage) })`);
    cycleResults.push(state);
    assert(state.history.trim().split(/\s+/).length >= (reply + 1) * 2, `Each Punisher test cycle step must include real White and Black moves: ${JSON.stringify(state)}`);
    assert.equal(state.keys.length, 0, `Punisher fixture ${reply + 1} must remain nonpersistent`);
    assert(state.status.includes('The Punisher'), `Punisher rule should remain visible: ${state.status}`);
    if (reply < 2) assert(state.strength.includes('Requested target 3200'), `First three Black turns use unrestricted Punisher request: ${JSON.stringify(state)}`);
  }
  assert(!cycleResults[2].strength.includes('Requested target 3200') && !cycleResults[2].strength.includes('unrestricted'),
    `After the third legal Black reply the next turn uses ordinary encounter strength: ${JSON.stringify(cycleResults[2])}`);
  return { initial, taunterAfter, jumped, cycleResults };
}

async function verifyCassiaShopUse(page, appUrl) {
  await evaluate(page, 'localStorage.clear()');
  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-cassia-shop` });
  await waitFor(page, `!!document.querySelector('#shop-heading') && !!document.querySelector('#consumable-hand')`, 'Cassia shop fixture');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for Cassia fixture', 35_000);
  const nonBossStatus = await evaluate(page, `document.querySelector('#run-live-status')?.innerText ?? ''`);
  assert(!/The Crusader|The Inquisition|special modifiers/.test(nonBossStatus), `Non-Boss status must not present a Boss-specific rule: ${nonBossStatus}`);
  await instrumentTouches(page);
  await tapElement(page, `document.querySelector('.market-card button[id^="select-"]')`, 'select a shop item before using Cassia');
  const before = await evaluate(page, `(() => {
    const cards = Array.from(document.querySelectorAll('#consumable-hand .hand-card'));
    const cassia = cards.find((card) => card.innerText.includes('Cassia the God of Chess'));
    return { count: cards.length, enabled: !!cassia?.querySelector('button:not(:disabled)'), hand: document.querySelector('#consumable-hand')?.innerText ?? '', cash: document.querySelector('#shop-cash')?.innerText ?? '' };
  })()`);
  assert.equal(before.count, 2, `Fixture should start with Cassia and one remaining held card: ${JSON.stringify(before)}`);
  assert(before.enabled, `Cassia's actual held-card button should be enabled in the shop: ${JSON.stringify(before)}`);
  await tapElement(page, `Array.from(document.querySelectorAll('#consumable-hand .hand-card')).find((card) => card.innerText.includes('Cassia the God of Chess'))?.querySelector('button:not(:disabled)')`, 'use Cassia');
  await waitFor(page, `document.querySelector('#consumable-hand')?.innerText.includes('The Princess') && !document.querySelector('#consumable-hand')?.innerText.includes('Cassia the God of Chess')`, 'Cassia consumed with remaining card retained');
  const after = await evaluate(page, `({ hand: document.querySelector('#consumable-hand')?.innerText ?? '', cash: document.querySelector('#shop-cash')?.innerText ?? '', guideOpen: !!document.querySelector('#field-guide-open') })`);
  assert(after.hand.includes('The Princess') && !after.hand.includes('Cassia the God of Chess'), `Only Cassia should leave the held hand: ${JSON.stringify(after)}`);
  await tapSelector(page, '#field-guide-open', 'open Field Guide after Cassia use');
  const guide = await evaluate(page, `({ direct: Array.from(document.querySelectorAll('#field-guide-entries .guide-check-row')).find((row) => row.innerText.includes('Direct Check'))?.innerText ?? '', capture: document.querySelector('#field-guide-entries .guide-capture-bonus')?.innerText ?? '' })`);
  assert(guide.direct.includes('Lv 2') && guide.capture.includes('Level 2'), `The real Field Guide should show Cassia's category and Capture Bonus levels: ${JSON.stringify(guide)}`);
  await tapSelector(page, '#field-guide-close', 'close Field Guide');
  return { before, after, guide };
}

async function verifyLiveTurnConsumables(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-live-consumables` });
  await waitFor(page, `document.querySelector('#consumable-hand')?.innerText.includes('Cards of Chess: Gold') && document.querySelector('#status')?.innerText.includes('Your move')`, 'stable White-turn consumable fixture');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for stable-turn consumable fixture', 35_000);
  await instrumentTouches(page);
  const before = await evaluate(page, `({ checks: document.querySelector('#run-check-text')?.innerText ?? '', moves: document.querySelector('#run-move-text')?.innerText ?? '', history: document.querySelector('#history')?.innerText ?? '', cards: Array.from(document.querySelectorAll('#consumable-hand .hand-card')).map((card) => ({ name: card.querySelector('h3')?.innerText ?? '', disabled: card.querySelector('button')?.disabled ?? true })) })`);
  const gold = before.cards.find((card) => card.name.includes('Cards of Chess: Gold'));
  const cassia = before.cards.find((card) => card.name.includes('Cassia the God of Chess'));
  assert(gold && gold.disabled, `A targeted safe card should wait for an actual target selection: ${JSON.stringify(before)}`);
  assert(cassia && !cassia.disabled, `A non-targeted safe card should be immediately usable on a stable White turn: ${JSON.stringify(before)}`);
  await setSelect(page, '[aria-label="Target for Cards of Chess: Gold"]', 'white:b:f1', 'Gold Head target on live White turn');
  await tapElement(page, `Array.from(document.querySelectorAll('#consumable-hand .hand-card')).find((card) => card.innerText.includes('Cards of Chess: Gold'))?.querySelector('button:not(:disabled)')`, 'use targeted Gold Head');
  await waitFor(page, `!document.querySelector('#consumable-hand')?.innerText.includes('Cards of Chess: Gold') && document.querySelector('#consumable-hand')?.innerText.includes('Cassia the God of Chess')`, 'targeted use consumes only its held instance');
  const afterTargeted = await evaluate(page, `({ checks: document.querySelector('#run-check-text')?.innerText ?? '', moves: document.querySelector('#run-move-text')?.innerText ?? '', history: document.querySelector('#history')?.innerText ?? '', target: document.querySelector('#board [data-square="f1"]')?.getAttribute('aria-label') ?? '', cards: Array.from(document.querySelectorAll('#consumable-hand .hand-card h3')).map((node) => node.innerText) })`);
  assert(afterTargeted.target.includes('Gold Head'), `Actual target should visibly retain the applied modifier: ${JSON.stringify(afterTargeted)}`);
  assert.equal(afterTargeted.checks, before.checks, `Using a targeted card must not spend a check: ${JSON.stringify({ before, afterTargeted })}`);
  assert.equal(afterTargeted.moves, before.moves, `Using a targeted card must not spend a move: ${JSON.stringify({ before, afterTargeted })}`);
  assert.equal(afterTargeted.history, before.history, 'Using a targeted card must not move a chess piece.');
  await tapElement(page, `Array.from(document.querySelectorAll('#consumable-hand .hand-card')).find((card) => card.innerText.includes('Cassia the God of Chess'))?.querySelector('button:not(:disabled)')`, 'use non-targeted Cassia on live White turn');
  await waitFor(page, `document.querySelector('#consumable-hand')?.innerText.includes('Consumable hand · 0/2')`, 'non-targeted use consumes its exact held instance');
  const afterNonTargeted = await evaluate(page, `({ checks: document.querySelector('#run-check-text')?.innerText ?? '', moves: document.querySelector('#run-move-text')?.innerText ?? '', history: document.querySelector('#history')?.innerText ?? '', cards: document.querySelectorAll('#consumable-hand .hand-card').length, keys: Object.keys(localStorage), direct: Array.from(document.querySelectorAll('#field-guide-entries .guide-check-row')).find((row) => row.innerText.includes('Direct Check'))?.innerText ?? '' })`);
  assert.equal(afterNonTargeted.checks, before.checks);
  assert.equal(afterNonTargeted.moves, before.moves);
  assert.equal(afterNonTargeted.history, before.history);
  assert.equal(afterNonTargeted.cards, 0);
  assert.equal(afterNonTargeted.keys.length, 0, 'The isolated fixture must not touch the player save.');
  await tapSelector(page, '#field-guide-open', 'open Field Guide after stable-turn use');
  const guide = await evaluate(page, `Array.from(document.querySelectorAll('#field-guide-entries .guide-check-row')).find((row) => row.innerText.includes('Direct Check'))?.innerText ?? ''`);
  assert(guide.includes('Lv 2'), `Cassia must apply through the real hand control: ${JSON.stringify({ afterNonTargeted, guide })}`);
  await verifyVisibleTouch(page);
  return { before, afterTargeted, afterNonTargeted, guide };
}

async function verifyEditionConsumables(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-live-edition-cards` });
  await waitFor(page, `document.querySelector('#consumable-hand')?.innerText.includes('Chaturanga: The Gambler') && document.querySelector('#status')?.innerText.includes('Your move')`, 'stable White-turn Edition card fixture');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for Edition card fixture', 35_000);
  await instrumentTouches(page);
  const before = await evaluate(page, `({ checks: document.querySelector('#run-check-text')?.innerText ?? '', moves: document.querySelector('#run-move-text')?.innerText ?? '', history: document.querySelector('#history')?.innerText ?? '', cards: Array.from(document.querySelectorAll('#consumable-hand .hand-card h3')).map((node) => node.innerText), keys: Object.keys(localStorage) })`);
  assert(before.cards.includes('Chaturanga: The Gambler') && before.cards.includes('Chaturanga: Magnetic'), `Both named source cards should be held in the isolated fixture: ${JSON.stringify(before)}`);
  assert.equal(before.keys.length, 0, 'Edition fixture must not read or write a normal player save.');
  await setSelect(page, '[aria-label="Target for Chaturanga: The Gambler"]', 'white:b:f1', 'The Gambler target on live White turn');
  await tapElement(page, `Array.from(document.querySelectorAll('#consumable-hand .hand-card')).find((card) => card.innerText.includes('Chaturanga: The Gambler'))?.querySelector('button:not(:disabled)')`, 'apply The Gambler');
  await waitFor(page, `document.querySelector('#consumable-hand')?.innerText.includes('Chaturanga: Magnetic') && !document.querySelector('#consumable-hand')?.innerText.includes('The Gambler') && document.querySelector('#board [data-square="f1"]')?.getAttribute('aria-label')?.includes('Glitched')`, 'Glitched assigned to the selected piece');
  await setSelect(page, '[aria-label="Target for Chaturanga: Magnetic"]', 'white:r:a1', 'Magnetic target on live White turn');
  await tapElement(page, `Array.from(document.querySelectorAll('#consumable-hand .hand-card')).find((card) => card.innerText.includes('Chaturanga: Magnetic'))?.querySelector('button:not(:disabled)')`, 'apply Magnetic');
  await waitFor(page, `document.querySelector('#consumable-hand')?.innerText.includes('Consumable hand · 0/2') && document.querySelector('#board [data-square="a1"]')?.getAttribute('aria-label')?.includes('Magnetic')`, 'Magnetic assigned to the selected piece');
  const after = await evaluate(page, `({ checks: document.querySelector('#run-check-text')?.innerText ?? '', moves: document.querySelector('#run-move-text')?.innerText ?? '', history: document.querySelector('#history')?.innerText ?? '', f1: document.querySelector('#board [data-square="f1"]')?.getAttribute('aria-label') ?? '', a1: document.querySelector('#board [data-square="a1"]')?.getAttribute('aria-label') ?? '', cards: document.querySelectorAll('#consumable-hand .hand-card').length, keys: Object.keys(localStorage) })`);
  assert.equal(after.checks, before.checks, `Targeted modifier use must not spend a check: ${JSON.stringify({ before, after })}`);
  assert.equal(after.moves, before.moves, `Targeted modifier use must not spend a move: ${JSON.stringify({ before, after })}`);
  assert.equal(after.history, before.history, 'Targeted modifier use must not move a chess piece.');
  assert.equal(after.cards, 0, 'Both successful uses should consume only their held card.');
  assert.equal(after.keys.length, 0, 'Edition fixture must remain isolated from the normal save.');
  await verifyVisibleTouch(page);
  return { before, after };
}

async function verifyRoyaltyDoubleTrouble(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-live-royalty-double-trouble` });
  await waitFor(page, `document.querySelector('#consumable-hand')?.innerText.includes('Cards of Chess: Royalty') && document.querySelector('#consumable-hand')?.innerText.includes('Cards of Chess: Double Trouble')`, 'Royalty and Double Trouble held-card fixture');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for Royalty/Double Trouble fixture', 35_000);
  await instrumentTouches(page);
  const before = await evaluate(page, `({ cards: Array.from(document.querySelectorAll('.market-owned-card')).map((card) => card.innerText), hand: document.querySelector('#consumable-hand')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert.equal(before.cards.length, 1, `The fixture begins with one Aura/growth-bearing Master Card: ${JSON.stringify(before)}`);
  assert.equal(before.keys.length, 0, 'The fixture must not read or write a normal player save.');
  await tapElement(page, `Array.from(document.querySelectorAll('#consumable-hand .hand-card')).find((card) => card.innerText.includes('Double Trouble'))?.querySelector('button:not(:disabled)')`, 'use Double Trouble');
  await waitFor(page, `document.querySelectorAll('.market-owned-card').length === 2 && document.querySelector('#consumable-hand')?.innerText.includes('Royalty')`, 'Double Trouble created a held copy and kept Royalty');
  const doubled = await evaluate(page, `Array.from(document.querySelectorAll('.market-owned-card')).map((card) => card.innerText)`);
  const instanceIds = doubled.map((card) => card.match(/instance ([^\s]+)/)?.[1] ?? '');
  assert(doubled.every((card) => card.includes('Opening Book')) && new Set(instanceIds).size === 2 && instanceIds.includes(before.cards[0].match(/instance ([^\s]+)/)?.[1] ?? ''), `The visible shop should show the retained effect and a distinct fresh instance ID: ${JSON.stringify({ before, doubled, instanceIds })}`);
  await setSelect(page, '[aria-label="Queen setup square"]', 'b3', 'Royalty Queen setup square');
  await setSelect(page, '[aria-label="Rook setup square"]', 'c3', 'Royalty Rook setup square');
  await tapElement(page, `document.querySelector('[aria-label="Confirm Royalty sacrifice and new pieces"]')`, 'confirm Royalty sacrifice');
  await tapElement(page, `Array.from(document.querySelectorAll('#consumable-hand .hand-card')).find((card) => card.innerText.includes('Royalty'))?.querySelector('button:not(:disabled)')`, 'use Royalty');
  await waitFor(page, `!document.querySelector('#consumable-hand')?.innerText.includes('Royalty') && document.querySelector('#board [data-square="b3"]')?.getAttribute('aria-label')?.includes('White q') && document.querySelector('#board [data-square="c3"]')?.getAttribute('aria-label')?.includes('White r')`, 'Royalty places its Queen and Rook through the visible hand controls');
  const after = await evaluate(page, `({ queen: document.querySelector('#board [data-square="b3"]')?.getAttribute('aria-label') ?? '', rook: document.querySelector('#board [data-square="c3"]')?.getAttribute('aria-label') ?? '', cards: document.querySelectorAll('.market-owned-card').length, hand: document.querySelector('#consumable-hand')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert.equal(after.cards, 2, 'Royalty must not remove either independently held Master Card copy.');
  assert.equal(after.keys.length, 0, 'The nonpersistent browser fixture must leave player storage untouched.');
  await verifyVisibleTouch(page);
  return { before, doubled, after };
}

async function verifyTicketMechanics(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-ticket-mechanics=boss` });
  await waitFor(page, `!!document.querySelector('#select-encounter')`, 'Boss encounter selection before setup');
  await tapSelector(page, '#select-encounter', 'open Boss setup');
  await waitFor(page, `!!document.querySelector('#reroll-boss-ticket')`, 'Disabler Ticket Boss control');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for Ticket Boss fixture', 35_000);
  const bossBefore = await evaluate(page, `({ text: document.querySelector('.boss-preview')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  await tapSelector(page, '#reroll-boss-ticket', 'pay to reroll the current Boss');
  await waitFor(page, `document.querySelector('.boss-preview')?.innerText !== ${JSON.stringify(bossBefore.text)} && document.body.innerText.includes('Paid $10')`, 'paid within-tier Boss reroll');
  await tapSelector(page, '#begin-encounter', 'begin rerolled Boss encounter');
  await waitFor(page, `document.querySelector('#run-move-text')?.innerText.includes('120 of 120')`, 'future encounter move allowance from both Move Tickets');
  const bossAfter = await evaluate(page, `({ moves: document.querySelector('#run-move-text')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert.equal(bossBefore.keys.length, 0, 'Ticket Boss fixture must remain outside player saves.');
  assert.equal(bossAfter.keys.length, 0, 'Ticket Boss fixture must remain nonpersistent.');
  assert(bossAfter.moves.includes('120 of 120'), `Both Move Tickets should apply to the new encounter: ${JSON.stringify(bossAfter)}`);

  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-ticket-mechanics=pack` });
  await waitFor(page, `document.querySelector('#shop-heading') && document.body.innerText.includes('Evolution')`, 'Chess Psychic Evolution Pack fixture');
  await tapElement(page, `Array.from(document.querySelectorAll('#run-transition-screen button')).find((button) => button.innerText.trim() === 'Select pack')`, 'select Evolution Pack');
  await tapElement(page, `Array.from(document.querySelectorAll('#run-transition-screen button')).find((button) => button.innerText.trim() === 'Open pack')`, 'open Evolution Pack');
  await waitFor(page, `Array.from(document.querySelectorAll('.pack-choice-card h3')).some((item) => item.innerText.includes('Courier Chess Study'))`, 'most-played Double Check study in Evolution reveal');
  const reveal = await evaluate(page, `Array.from(document.querySelectorAll('.pack-choice-card h3')).map((item) => item.innerText)`);
  assert.equal(reveal.filter((item) => item.includes('Courier Chess Study')).length, 1, `The study should appear once in the reveal: ${JSON.stringify(reveal)}`);
  await tapElement(page, `Array.from(document.querySelectorAll('#run-transition-screen button')).find((button) => button.innerText.includes('Select Chessvolution: Courier Chess Study'))`, 'select guaranteed Chessvolution study');
  await tapSelector(page, '#pack-confirm', 'confirm guaranteed Chessvolution study');
  await waitFor(page, `document.querySelector('#consumable-hand')?.innerText.includes('Chessvolution: Courier Chess Study')`, 'hold guaranteed study after pack choice');
  const packAfter = await evaluate(page, `({ hand: document.querySelector('#consumable-hand')?.innerText ?? '', keys: Object.keys(localStorage) })`);

  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-ticket-mechanics=score` });
  await waitFor(page, `document.querySelector('#board [data-square="e2"]') && document.querySelector('#consumable-hand')?.innerText.includes('Chaturanji Study')`, 'Check Theorist legal-score fixture');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for Check Theorist move', 35_000);
  await instrumentTouches(page);
  await tapSelector(page, '#board [data-square="e2"]', 'select White rook');
  await tapSelector(page, '#board [data-square="e7"]', 'play actual Direct Check');
  await waitFor(page, `document.querySelector('#run-breakdown')?.innerText.includes('Check Theorist Ticket')`, 'Check Theorist committed score operation');
  const scored = await evaluate(page, `({ breakdown: document.querySelector('#run-breakdown')?.innerText ?? '', hand: document.querySelector('#consumable-hand')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert(scored.breakdown.includes('1 held study') && scored.hand.includes('Chaturanji Study'), `The study should multiply the actual check and remain held: ${JSON.stringify(scored)}`);
  assert.equal(packAfter.keys.length, 0, 'Pack fixture must remain isolated from the player save.');
  assert.equal(scored.keys.length, 0, 'Scoring fixture must remain isolated from the player save.');
  await verifyVisibleTouch(page);
  return { bossBefore, bossAfter, reveal, packAfter, scored };
}

async function verifyTimeMachineDifficulty(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-ticket-mechanics=rewind` });
  await waitFor(page, `!!document.querySelector('#buy-ticket-time-machine')`, 'Time Machine protected offer in mobile shop');
  const before = await evaluate(page, `({ offer: document.querySelector('.ante-ticket')?.innerText ?? '', cash: document.querySelector('.market-cash')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert(before.offer.includes('Time Machine') && before.offer.includes('$10'), `The actual Ticket offer should be visible and priced: ${JSON.stringify(before)}`);
  await tapSelector(page, '#buy-ticket-time-machine', 'buy Time Machine Ticket');
  await waitFor(page, `document.querySelector('#buy-ticket-time-machine')?.disabled && document.querySelector('.market-cash')?.innerText.includes('$15')`, 'Ticket purchase and saved sold state');
  const purchased = await evaluate(page, `({ offer: document.querySelector('.ante-ticket')?.innerText ?? '', cash: document.querySelector('.market-cash')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert(purchased.offer.includes('purchased') && purchased.keys.length === 0, `Ticket purchase must remain a nonpersistent isolated fixture: ${JSON.stringify(purchased)}`);
  await tapSelector(page, '#leave-shop', 'leave shop for next not-yet-started opponent');
  await waitFor(page, `document.querySelector('.transition-eyebrow')?.innerText.includes('PHYSICAL SET 2')`, 'lower effective difficulty on the unchanged physical encounter');
  const next = await evaluate(page, `({ title: document.querySelector('.transition-eyebrow')?.innerText ?? '', cards: Array.from(document.querySelectorAll('.encounter-select-card')).map((card) => card.innerText), checks: document.querySelector('#run-check-text')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert(next.title.includes('ANTE 1') && next.cards.some((card) => card.includes('Your Enemy') && card.includes('150 point quota')),
    `The physical second set should retain its Enemy role while using effective Ante 1 difficulty: ${JSON.stringify(next)}`);
  assert(next.checks.includes('3 of 3') && next.keys.length === 0, `Time Machine should apply its future check penalty without touching player saves: ${JSON.stringify(next)}`);
  await assertPhoneLayout(page, 'Time Machine next encounter at 390×844');
  return { before, purchased, next };
}

async function verifyFullHandPackOpen(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-pack-full-hand` });
  await waitFor(page, `!!document.querySelector('#shop-heading') && document.querySelector('#consumable-hand')?.innerText.includes('2/2')`, 'full-hand pack fixture');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for full-hand pack fixture', 35_000);
  await instrumentTouches(page);
  await tapButtonInTextCard(page, '.market-tile', 'Normal Chaturanga Pack', 'Select pack', 'select pack with full hand');
  await tapButtonInTextCard(page, '.market-tile', 'Normal Chaturanga Pack', 'Open pack', 'open pack with full hand');
  await waitFor(page, `!!document.querySelector('#pack-heading') && document.querySelectorAll('.pack-choice-card').length === 3`, 'pack reveal with full hand');
  const opened = await evaluate(page, `({ heading: document.querySelector('#pack-heading')?.innerText ?? '', hand: document.querySelector('#consumable-hand')?.innerText ?? '', choices: document.querySelectorAll('.pack-choice-card').length })`);
  assert.equal(opened.choices, 3, `Normal pack should reveal its three choices: ${JSON.stringify(opened)}`);
  assert(opened.hand.includes('Consumable hand · 2/2'), `Opening must preserve the full existing hand: ${JSON.stringify(opened)}`);
  await tapSelector(page, '#pack-choice-0', 'select a pack output at full capacity');
  await tapSelector(page, '#pack-confirm', 'attempt full-capacity pack choice');
  await waitFor(page, `document.querySelector('#pack-heading') && document.querySelector('#consumable-hand')?.innerText.includes('2/2')`, 'capacity-rejected pack choice remains recoverable');
  await tapSelector(page, '#pack-skip', 'skip capacity-blocked pack choice');
  await waitFor(page, `document.querySelector('#shop-heading') && document.querySelector('#consumable-hand')?.innerText.includes('2/2')`, 'return to shop with held cards retained');
  const skipped = await evaluate(page, `({ hand: document.querySelector('#consumable-hand')?.innerText ?? '', cash: document.querySelector('.market-cash')?.innerText ?? '', message: document.querySelector('#shop-heading')?.parentElement?.innerText ?? '' })`);
  assert(skipped.hand.includes('The Princess') && skipped.hand.includes('Chaturanji Study'), `Skipping should retain both held cards: ${JSON.stringify(skipped)}`);
  assert(skipped.cash.includes('$16'), `Paid pack stays paid when its full-capacity choice is skipped: ${JSON.stringify(skipped)}`);
  return { opened, skipped };
}

async function verifyAscensionAcquisition(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-preview-ascension-pack` });
  await waitFor(page, `!!document.querySelector('#pack-heading') && Array.from(document.querySelectorAll('.pack-choice-card')).some((card) => card.innerText.includes('Cards of Chess: Ascension'))`, 'seeded Ascension pack fixture');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness for Ascension fixture', 35_000);
  await instrumentTouches(page);
  const reveal = await evaluate(page, `({ heading: document.querySelector('#pack-heading')?.innerText ?? '', offers: Array.from(document.querySelectorAll('.pack-choice-card')).map((card) => card.innerText), keys: Object.keys(localStorage) })`);
  assert(reveal.offers.some((offer) => offer.includes('Cards of Chess: Ascension')), `Actual seeded Cards of Chess reducer should reveal Ascension: ${JSON.stringify(reveal)}`);
  assert.equal(reveal.keys.length, 0, `Development fixture must not read/write a normal save: ${JSON.stringify(reveal.keys)}`);
  await tapElement(page, `Array.from(document.querySelectorAll('.pack-choice-card')).find((card) => card.innerText.includes('Cards of Chess: Ascension'))?.querySelector('button')`, 'select Ascension from actual pack reveal');
  await tapSelector(page, '#pack-confirm', 'confirm Ascension pack choice');
  await waitFor(page, `document.querySelector('#shop-heading') && Array.from(document.querySelectorAll('#consumable-hand .hand-card')).some((card) => card.innerText.includes('Cards of Chess: Ascension'))`, 'Ascension added to actual held hand');
  await tapElement(page, `Array.from(document.querySelectorAll('#consumable-hand .hand-card')).find((card) => card.innerText.includes('Cards of Chess: Ascension'))?.querySelector('button:not(:disabled)')`, 'use Ascension from actual shared hand');
  await waitFor(page, `['Magnus Carlsen', 'Garry Kasparov', 'Hikaru Nakamura', 'Javokhir Sindarov', 'Viswanathan Anand'].some((name) => document.body.innerText.includes(name)) && !document.querySelector('#consumable-hand')?.innerText.includes('Cards of Chess: Ascension')`, 'Legendary granted and Ascension consumed');
  const result = await evaluate(page, `({ masterCards: document.body.innerText, hand: document.querySelector('#consumable-hand')?.innerText ?? '', message: document.querySelector('#shop-heading')?.parentElement?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert(['Magnus Carlsen', 'Garry Kasparov', 'Hikaru Nakamura', 'Javokhir Sindarov', 'Viswanathan Anand'].some((name) => result.masterCards.includes(name)), `Exactly one eligible Legendary should be visible after Ascension: ${JSON.stringify(result)}`);
  assert.equal(result.keys.length, 0, `Ascension fixture must remain nonpersistent: ${JSON.stringify(result.keys)}`);
  await verifyVisibleTouch(page);
  return { reveal, result };
}

async function verifyFullGameDevConsole(page, appUrl) {
  await page.call('Page.navigate', { url: `${appUrl}?dev-full-game-test` });
  await waitFor(page, `!!document.querySelector('#dev-full-test-command')`, 'isolated full-game dev console');
  await waitFor(page, `document.body.innerText.includes('Local Fairy-Stockfish is ready.')`, 'engine readiness in dev console', 35_000);
  const initialKeys = await evaluate(page, `Object.keys(localStorage)`);
  assert.equal(initialKeys.length, 0, `Fresh isolated dev console must not read/write a player save: ${JSON.stringify(initialKeys)}`);
  const runCommand = async (command) => {
    const output = await evaluate(page, `(() => {
      const input = document.querySelector('#dev-full-test-command');
      if (!input) return 'missing dev command input';
      input.value = ${JSON.stringify(command)};
      input.closest('form')?.requestSubmit();
      return document.querySelector('.dev-full-test-console [role="status"]')?.innerText ?? '';
    })()`);
    return output;
  };
  const grantedMaster = await runCommand('give mc true-pawn');
  const grantedConsumable = await runCommand('give consumable "Chaturanga: The Princess"');
  assert(grantedMaster.includes('added true-pawn') && grantedConsumable.includes('Chaturanga: The Princess'), 'Fixture grants should use validated inventory commands');
  const inventory = await runCommand('list inventory');
  const masterId = inventory.match(/mc ([^\s]+) true-pawn/)?.[1];
  const consumableId = inventory.match(/consumable ([^\s]+) Chaturanga: The Princess/)?.[1];
  assert(masterId && consumableId, `Inventory listing should expose exact held instance IDs: ${inventory}`);
  const removedMaster = await runCommand(`remove mc ${masterId}`);
  const removedConsumable = await runCommand(`remove consumable ${consumableId}`);
  assert(removedMaster.includes('Removed held Master Card') && removedConsumable.includes('Removed held consumable'), 'Exact held identities should be removable from isolated inventory');
  const spawned = await runCommand('spawn queen d3 edition=glass aura=rainbow head=red');
  assert(spawned.includes('placed on d3'), `Actual console should accept a validated type/square spawn: ${spawned}`);
  const d3Before = await evaluate(page, `document.querySelector('#board [data-square="d3"]')?.getAttribute('aria-label') ?? ''`);
  assert(['glass', 'rainbow', 'red'].every((value) => d3Before.toLowerCase().includes(value)), `Spawned piece should show its inline modifiers on the real board: ${d3Before}`);
  const listed = await runCommand('list pieces');
  assert(listed.includes('d3 q') && listed.includes('white:k:e1'), `Piece listing should include square, type and exact IDs: ${listed}`);
  const cleared = await runCommand('modifier d3 head clear');
  assert(cleared.includes('head cleared'), `Square modifier command should clear the selected Head slot: ${cleared}`);
  const removed = await runCommand('remove d3');
  assert(removed.includes('Removed') && removed.includes('from d3'), `Square removal should use the legal setup reducer: ${removed}`);
  const jumped = await runCommand('jump boss the-press');
  assert(jumped.includes('final Ante 8') && jumped.includes('normal encounter setup'), `Explicit final Boss jump should use the configured final tier: ${jumped}`);
  const status = await runCommand('status');
  assert(status.includes('Ante 8') && status.includes('Boss') && status.includes('0/750000') && status.includes('100/100'), `Final Boss jump should show its actual quota and allowance: ${status}`);
  await waitFor(page, `!!document.querySelector('#board [data-square="e2"]')`, 'final Boss board after jump');
  await tapSelector(page, '#board [data-square="e2"]', 'select White pawn after Boss jump');
  const targets = await evaluate(page, `Array.from(document.querySelectorAll('#board .square.target')).map((node) => node.dataset.square)`);
  assert(targets.includes('e4'), `The jumped Boss must retain normal legal chess move generation: ${targets}`);
  await tapSelector(page, '#board [data-square="e4"]', 'play legal e4 after Boss jump');
  await waitFor(page, `document.querySelector('#history')?.innerText.includes('e4') && document.body.innerText.includes('Stockfish replied')`, 'legal White move and engine response after Boss jump', 25_000);
  const after = await evaluate(page, `({ history: document.querySelector('#history')?.innerText ?? '', status: document.querySelector('#run-live-status')?.innerText ?? '', keys: Object.keys(localStorage) })`);
  assert(after.history.trim().split(/\s+/).length >= 2 && after.history.includes('e4'), `The pinned engine should make a legal Black reply in the jumped Boss encounter: ${JSON.stringify(after)}`);
  assert.equal(after.keys.length, 0, `Dev Boss jump must remain nonpersistent: ${JSON.stringify(after.keys)}`);
  return { inventory, removedMaster, removedConsumable, spawned, listed, cleared, removed, jumped, status, after };
}

async function main() {
  const profileDir = await mkdtemp(join(tmpdir(), 'checkmate-browser-smoke-'));
  let vite;
  let chrome;
  let browser;
  let page;
  let pageErrors = [];
  let httpErrors = [];
  const result = { viewport, chromium };
  try {
    vite = await startDevServer();
    chrome = await launchChromium(profileDir);
    browser = new Cdp(chrome.endpoint);
    await browser.call('Target.setDiscoverTargets', { discover: true });
    page = await browserTarget(browser, chrome.port);
    ({ pageErrors, httpErrors } = await configurePage(page));
    try {
      const only = process.env.CHECKMATE_BROWSER_SMOKE_ONLY;
      const checks = [
        ['ticketShop', verifyAnteTicketShop], ['bossCashoutStatus', verifyBossCashoutStatus], ['cassiaShop', verifyCassiaShopUse],
        ['liveTurnConsumables', verifyLiveTurnConsumables], ['editionConsumables', verifyEditionConsumables], ['royaltyDoubleTrouble', verifyRoyaltyDoubleTrouble], ['fullHandPack', verifyFullHandPackOpen], ['ascension', verifyAscensionAcquisition],
        ['devConsole', verifyFullGameDevConsole], ['ticketMechanics', verifyTicketMechanics], ['timeMachineDifficulty', verifyTimeMachineDifficulty], ['liveCycle', verifyLiveCycle], ['mobileInventory', verifyMobileInventory], ['taunterPunisher', verifyTaunterPunisher],
      ];
      assert(!only || checks.some(([name]) => name === only), `Unknown browser smoke filter: ${only}`);
      for (const [name, check] of checks) if (!only || name === only) result[name] = await check(page, vite.url);
    } catch (error) {
      const browserState = page ? await evaluate(page, `({ url: location.href, readyState: document.readyState, isolated: crossOriginIsolated, controlled: !!navigator.serviceWorker?.controller, storage: Object.entries(localStorage).map(([key, raw]) => { try { const value = JSON.parse(raw); return { key, raw, schema: value?.schema, phase: value?.run?.phase, encounterIndex: value?.run?.encounterIndex, cash: value?.run?.cash }; } catch { return { key, raw }; } }), body: document.body?.innerText?.slice(0,1600) ?? '' })`).catch((readError) => ({ readError: String(readError) })) : {};
      throw new Error(`${error.message}\nBrowser state: ${JSON.stringify(browserState)}\nBrowser HTTP errors: ${JSON.stringify(httpErrors)}\nBrowser errors: ${pageErrors.join(' | ') || 'none'}`);
    }
    assert.equal(pageErrors.length, 0, `Browser should not report JavaScript/runtime errors: ${pageErrors.join(' | ')}`);
    result.consoleErrors = pageErrors;
    process.stdout.write(`${JSON.stringify({ ok: true, ...result }, null, 2)}\n`);
  } finally {
    await page?.close();
    await browser?.close();
    for (const child of [chrome?.child]) {
      if (!child || child.exitCode !== null) continue;
      try { process.kill(-child.pid, 'SIGTERM'); } catch { child.kill('SIGTERM'); }
      await Promise.race([new Promise((resolveExit) => child.once('exit', resolveExit)), pause(2_000)]);
      if (child.exitCode === null) {
        try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
      }
    }
    await vite?.server.close();
    await rm(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

main().catch((error) => {
  process.stderr.write(`${error.stack ?? error}\n`);
  process.exitCode = 1;
});
