import { Chess, type Square } from 'chess.js';
import { CONSUMABLE_DEFINITIONS, consumableCapacity, masterCardCapacity, createAnteRun, useConsumable, type AnteRun, type Consumable } from '../roguelike/anteRun';

export const BENCH_IMPLEMENTED: readonly Consumable[] = [
  'Chessvolution: Chaturanji Study', 'Chessvolution: Chaturanga Study', 'Chessvolution: Courier Chess Study',
  'Chessvolution: Shatranj Study', 'Chessvolution: Xiangqi Study', 'Chessvolution: Shogi Study',
  'Chessvolution: Makruk Study', 'Chessvolution: Sittuyin Study',
  'Chaturanga: The Princess', 'Chaturanga: Pollution', 'Chaturanga: The Wheat and Chessboard Problem', 'Chaturanga: King Shirham', 'Chaturanga: The Turk', 'Cards of Chess: Gold', 'Cards of Chess: Sacrifice!', 'Cards of Chess: Talent', 'Cards of Chess: Deja Vu', 'Cards of Chess: Greed', 'Cards of Chess: Apocalypse',
];

export const BENCH_UNAVAILABLE: readonly { item: Consumable; status: string }[] = [
  { item: 'Chaturanga: Capture Study', status: 'No-op in the current reducer: Capture Check is a legacy alias, not an eligible category.' },
  { item: 'Chessvolution: Chaturanga', status: 'Legacy alias; the supported card is Chessvolution: Chaturanga Study.' },
  { item: 'Chaturanga: Direct Study', status: 'Revival prototype; not an authorized new offer or grant.' },
  { item: 'Chaturanga: Knight Drill', status: 'Revival prototype; not an authorized new offer or grant.' },
  { item: 'Chaturanga: Tempered Training', status: 'Revival prototype; not an authorized new offer or grant.' },
  { item: 'Chaturanga: Laminated Polish', status: 'Revival prototype; not an authorized new offer or grant.' },
  { item: 'Recruitment: Tempered Rook', status: 'Revival pack substitution; not a source-named pack output.' },
  { item: 'Strategy: Rook Tempering', status: 'Revival pack substitution; not a source-named pack output.' },
  { item: 'Strategy: Knight Drill', status: 'Revival pack substitution; not a source-named pack output.' },
  { item: 'Strategy: File Scholar', status: 'Revival pack substitution; not a source-named pack output.' },
  { item: 'Strategy: Capture Focus', status: 'Revival pack substitution; not a source-named pack output.' },
  { item: 'Cards of Chess: Sacrifice!', status: 'Retained legacy item; Purple Head capture effect is not implemented.' },
  { item: 'Cards of Chess: Sacrifice Pair', status: 'Unavailable: old reserve-piece target conflicts with the approved no-reserve army.' },
  { item: 'Cards of Chess: Sacrifice Trio', status: 'Unavailable: old reserve-piece target conflicts with the approved no-reserve army.' },
  { item: 'Recruitment: Reserve Knight', status: 'Unavailable: reserve-piece actions are not part of the approved army.' },
];

type BenchController = { run: AnteRun; selected: Consumable; heldSerial: number; eventSerial: number; trace: string[] };

function instanceSummary(run: AnteRun): string {
  const deployed = Object.values(run.army.lineup).map((id) => run.army.pieces[id]).filter(Boolean);
  const modifiers = deployed.filter((piece) => piece.editionId || piece.auraId || piece.headId);
  return [
    `phase ${run.phase}; synthetic cash $${run.cash}; score ${run.score}; checks ${run.checksLeft}; moves ${run.movesLeft}`,
    `${deployed.length} deployed pieces; ${run.consumables.length}/${consumableCapacity(run)} held; Master Cards ${run.masterCards.length}/${masterCardCapacity(run)}`,
    `levels ${Object.entries(run.levels).map(([key, value]) => `${key} ${value}`).join(' · ') || 'none'}`,
    `modified IDs ${modifiers.map((piece) => `${piece.id}${piece.editionId ? ` [${piece.editionId}]` : ''}${piece.auraId ? ` [${piece.auraId}]` : ''}${piece.headId ? ` [${piece.headId} Head]` : ''}`).join(', ') || 'none'}`,
  ].join('\n');
}

function changedByUse(before: AnteRun, after: AnteRun): boolean {
  return before.army !== after.army || before.cash !== after.cash || before.levels !== after.levels
    || before.masterCards !== after.masterCards || before.permanentPieceChipBonus !== after.permanentPieceChipBonus
    || before.randomCounters !== after.randomCounters || before.consumables !== after.consumables
    || before.heldConsumableIds !== after.heldConsumableIds || before.processedEventIds !== after.processedEventIds;
}

function pieceTargets(run: AnteRun, item: Consumable): Array<[string, string]> {
  return Object.values(run.army.pieces).filter((piece) => piece.type !== 'k' && !['destroyed', 'sold'].includes(piece.status))
    .sort((a, b) => a.id.localeCompare(b.id)).map((piece) => [piece.id, `${piece.type.toUpperCase()} · ${piece.id}${piece.editionId ? ` · ${piece.editionId}` : ''}${piece.auraId ? ` · ${piece.auraId}` : ''}${piece.headId ? ` · ${piece.headId} Head` : ''}`]);
}

function makeSelect(label: string, entries: Array<[string, string]>, placeholder: string): HTMLSelectElement {
  const select = document.createElement('select');
  select.setAttribute('aria-label', label);
  const first = document.createElement('option'); first.value = ''; first.textContent = placeholder; select.append(first);
  for (const [value, text] of entries) { const option = document.createElement('option'); option.value = value; option.textContent = text; select.append(option); }
  return select;
}

const glyphs: Record<string, string> = { wk:'♔', wq:'♕', wr:'♖', wb:'♗', wn:'♘', wp:'♙', bk:'♚', bq:'♛', br:'♜', bb:'♝', bn:'♞', bp:'♟' };
function renderPreviewBoard(run: AnteRun): HTMLElement {
  const board = document.createElement('div'); board.className = 'dev-bench-board'; board.setAttribute('role', 'grid'); board.setAttribute('aria-label', 'Non-interactive piece modifier preview');
  const chess = new Chess(run.encounterStartFen);
  chess.board().forEach((row, r) => row.forEach((piece, c) => {
    const square = `${String.fromCharCode(97 + c)}${8-r}` as Square;
    const cell = document.createElement('div'); cell.className = `dev-bench-square prep-square ${(r+c)%2 ? 'dark' : 'light'}`; cell.setAttribute('role', 'gridcell');
    const pieceId = run.boardIds[square];
    cell.setAttribute('aria-label', `${square}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ' empty'}`);
    if (piece) {
      const visual = document.createElement('span'); visual.className = 'piece-visual';
      const symbol = document.createElement('span'); symbol.className = 'piece-glyph'; symbol.textContent = glyphs[piece.color + piece.type]; visual.append(symbol);
      const owned = pieceId ? run.army.pieces[pieceId] : undefined;
      const marks: Array<[string,string,string]> = [];
      if (owned?.editionId) marks.push(['edition-marker', owned.editionId === 'tempered' ? 'T' : owned.editionId === 'glass' ? 'G' : owned.editionId === 'plastic' ? 'P' : owned.editionId === 'ancient' ? 'A' : owned.editionId === 'gold' ? 'Au' : owned.editionId === 'glitched' ? 'Gl' : 'M', `${owned.editionId} edition`]);
      if (owned?.headId) marks.push(['head-marker', owned.headId === 'gold' ? 'Au' : owned.headId === 'blue' ? 'B' : owned.headId === 'purple' ? 'Pu' : 'R', `${owned.headId} Head`]);
      if (owned?.auraId) marks.push(['aura-marker', owned.auraId === 'laminated' ? 'L' : owned.auraId === 'rainbow' ? 'R' : 'N', `${owned.auraId} aura`]);
      for (const [kind, text, title] of marks) { const marker = document.createElement('span'); marker.className = `piece-marker ${kind}`; marker.textContent = text; marker.title = title; marker.setAttribute('aria-hidden', 'true'); visual.append(marker); }
      if (marks.length) cell.classList.add('has-piece-modifiers');
      cell.append(visual);
    }
    board.append(cell);
  }));
  return board;
}

export function mountConsumableBench(host: HTMLElement): void {
  const style = document.createElement('style'); style.dataset.devConsumableBench = 'true';
  style.textContent = `.dev-consumable-bench{max-width:1120px}.dev-consumable-bench>header p{max-width:80ch;line-height:1.55}.dev-bench-warning{padding:12px 14px;border-left:4px solid #d7a750;background:#302b20;color:#f2dfae;line-height:1.5}.dev-bench-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;max-width:820px;margin:18px 0}.dev-bench-controls select,.dev-bench-controls button{min-width:0;min-height:44px;padding:9px 12px;background:#242b26;color:#f0f2ee;border:1px solid #68755e;font:inherit}.dev-bench-controls select:first-child{grid-column:1/-1}.dev-bench-state{white-space:pre-wrap;overflow-wrap:anywhere;padding:14px;background:#101512;border:1px solid #56634f;color:#e6e9dc;font:500 .86rem/1.55 ui-monospace,monospace}.dev-bench-board{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));width:min(100%,min(56vw,620px));aspect-ratio:1;border:2px solid #c5a85f;margin:18px 0}.dev-bench-square{display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;padding:0}.dev-bench-preview-legend{color:#cbd2cc;font-size:.82rem;line-height:1.5;max-width:75ch}.dev-bench-inventory{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 24px;padding:16px;background:#202722;border:1px solid #424d43}.dev-bench-inventory h2{grid-column:1/-1;margin:10px 0 0;font:500 1.3rem Georgia,serif;color:#f0d78e}.dev-bench-inventory ul{margin:0;padding-left:22px;line-height:1.5;color:#d9dfd6}.dev-bench-inventory li{margin:7px 0}.dev-bench-trace{padding:12px 16px 12px 34px;border-left:3px solid #789078;background:#202722;color:#dde4dc;line-height:1.5;overflow-wrap:anywhere}@media(max-width:620px){.dev-bench-controls,.dev-bench-inventory{grid-template-columns:1fr}.dev-bench-controls select:first-child{grid-column:auto}.dev-bench-inventory h2{grid-column:auto}.dev-bench-board{width:min(100%,88vw)}}`;
  document.head.append(style);
  const controller: BenchController = { run: createAnteRun('dev-consumable-bench-v1', 'prep'), selected: BENCH_IMPLEMENTED[0], heldSerial: 0, eventSerial: 0, trace: ['Reset to deterministic Ante 1 prep fixture.'] };
  const render = () => {
    host.replaceChildren();
    const warning = document.createElement('p'); warning.className = 'dev-bench-warning';
    warning.textContent = 'Bench-only inventory is granted without charge. Reducer mutations run in memory and are discarded by Reset or reload. This page does not touch the normal save key.';
    const controls = document.createElement('section'); controls.className = 'dev-bench-controls';
    const itemSelect = makeSelect('Implemented consumable', BENCH_IMPLEMENTED.map((item) => [item, `${item} — ${CONSUMABLE_DEFINITIONS[item].effect}`]), 'Choose implemented item');
    itemSelect.value = controller.selected;
    itemSelect.addEventListener('change', () => { controller.selected = itemSelect.value as Consumable; render(); });
    const grant = document.createElement('button'); grant.type = 'button'; grant.className = 'undo'; grant.textContent = 'Grant selected card to fixture hand'; grant.disabled = controller.run.consumables.length >= consumableCapacity(controller.run) || controller.run.consumables.includes(controller.selected);
    grant.addEventListener('click', () => {
      if (controller.run.consumables.length >= consumableCapacity(controller.run)) return;
      const heldId = `bench-held:${controller.heldSerial++}`;
      controller.run = { ...controller.run, consumables: [...controller.run.consumables, controller.selected], heldConsumableIds: [...controller.run.heldConsumableIds, heldId], nextHeldConsumableSerial: controller.heldSerial };
      controller.trace.unshift(`Granted ${controller.selected} as ${heldId} (bench-only).`); render();
    });
    const pieceTargeted = ['Chaturanga: Tempered Training', 'Chaturanga: Laminated Polish', 'Chaturanga: The Princess', 'Cards of Chess: Deja Vu', 'Cards of Chess: Apocalypse'].includes(controller.selected);
    const targetPiece = makeSelect('Piece target', pieceTargets(controller.run, controller.selected), 'Choose piece target');
    const squares = Array.from({ length: 24 }, (_, n) => `${String.fromCharCode(97 + n % 8)}${1 + Math.floor(n / 8)}`)
      .filter((square) => !controller.run.army.lineup[square as keyof typeof controller.run.army.lineup]);
    const firstSquare = makeSelect('First vacant setup square', squares.map((square) => [square, square]), 'First vacant square');
    const secondSquare = makeSelect('Second vacant setup square', squares.map((square) => [square, square]), 'Second vacant square');
    const squareTargeted = controller.selected === 'Recruitment: Tempered Rook' || controller.selected === 'Cards of Chess: Apocalypse';
    const confirm = document.createElement('input'); confirm.type = 'checkbox'; confirm.setAttribute('aria-label', 'Confirm Apocalypse creates both copies');
    const confirmLabel = document.createElement('label'); confirmLabel.append(confirm, document.createTextNode(' Confirm the two-copy creation.'));
    const use = document.createElement('button'); use.type = 'button'; use.className = 'undo'; use.textContent = 'Use selected held instance';
    use.addEventListener('click', () => {
      const heldIndex = controller.run.consumables.indexOf(controller.selected);
      const heldId = heldIndex >= 0 ? controller.run.heldConsumableIds[heldIndex] : undefined;
      if (!heldId) { controller.trace.unshift('Rejected: grant a held card first.'); render(); return; }
      const target = controller.selected === 'Cards of Chess: Apocalypse' ? [targetPiece.value, firstSquare.value, secondSquare.value]
        : controller.selected === 'Recruitment: Tempered Rook' ? firstSquare.value
          : ['Chaturanga: Tempered Training', 'Chaturanga: Laminated Polish', 'Chaturanga: The Princess', 'Cards of Chess: Deja Vu'].includes(controller.selected) ? targetPiece.value : undefined;
      const before = controller.run;
      controller.eventSerial++;
      const next = useConsumable(before, heldId, target, controller.selected !== 'Cards of Chess: Apocalypse' || confirm.checked, `bench-use:${controller.eventSerial}`, heldId);
      controller.run = next;
      controller.trace.unshift(changedByUse(before, next) ? `${next.message} [event bench-use:${controller.eventSerial}]` : `Rejected without mutation: ${controller.selected}; held card and state retained.`);
      render();
    });
    const reject = document.createElement('button'); reject.type = 'button'; reject.className = 'undo'; reject.textContent = 'Verify blocked-phase rejection';
    reject.addEventListener('click', () => {
      const heldIndex = controller.run.consumables.indexOf(controller.selected);
      const heldId = heldIndex >= 0 ? controller.run.heldConsumableIds[heldIndex] : undefined;
      if (!heldId) { controller.trace.unshift('Rejected: grant a held card first.'); render(); return; }
      const blocked = { ...controller.run, phase: 'lost' as const };
      const next = useConsumable(blocked, heldId, undefined, true, `bench-blocked:${++controller.eventSerial}`, heldId);
      controller.trace.unshift(next === blocked ? 'PASS: the real reducer denied use after terminal loss; state and held ID remained.' : 'FAIL: blocked-phase command changed its input.');
      render();
    });
    const invalid = document.createElement('button'); invalid.type = 'button'; invalid.className = 'undo'; invalid.textContent = 'Verify invalid target rejection';
    invalid.addEventListener('click', () => {
      const heldIndex = controller.run.consumables.indexOf(controller.selected);
      const heldId = heldIndex >= 0 ? controller.run.heldConsumableIds[heldIndex] : undefined;
      if (!heldId) { controller.trace.unshift('Rejected: grant a held card first.'); render(); return; }
      const targeted = ['Chaturanga: Tempered Training', 'Chaturanga: Laminated Polish', 'Chaturanga: The Princess', 'Cards of Chess: Deja Vu', 'Cards of Chess: Apocalypse', 'Recruitment: Tempered Rook'].includes(controller.selected);
      const invalidTarget = controller.selected === 'Cards of Chess: Apocalypse' ? ['white:r:a1', 'a3', 'a3']
        : controller.selected === 'Recruitment: Tempered Rook' ? 'a1'
          : targeted ? 'white:k:e1' : undefined;
      const before = controller.run;
      const wrongHeldId = `bench-invalid-held:${controller.eventSerial}`;
      const next = targeted ? useConsumable(before, heldId, invalidTarget, true, `bench-invalid:${++controller.eventSerial}`, heldId)
        : useConsumable(before, wrongHeldId, undefined, true, `bench-invalid:${++controller.eventSerial}`, heldId);
      controller.trace.unshift(changedByUse(before, next) ? `FAIL: invalid target mutated ${controller.selected}.` : `PASS: ${targeted ? 'invalid target' : 'wrong held-instance ID'} denied for ${controller.selected}; no card, cash or roster change.`);
      render();
    });
    const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'undo'; reset.textContent = 'Reset deterministic fixture';
    reset.addEventListener('click', () => { controller.run = createAnteRun('dev-consumable-bench-v1', 'prep'); controller.heldSerial = 0; controller.eventSerial = 0; controller.trace = ['Reset to deterministic Ante 1 prep fixture.']; render(); });
    controls.append(itemSelect, grant);
    if (pieceTargeted) controls.append(targetPiece);
    if (squareTargeted) controls.append(firstSquare);
    if (controller.selected === 'Cards of Chess: Apocalypse') controls.append(secondSquare, confirmLabel);
    controls.append(use, invalid, reject, reset);
    const status = document.createElement('pre'); status.className = 'dev-bench-state'; status.setAttribute('aria-label', 'Fixture state'); status.textContent = instanceSummary(controller.run);
    const inventory = document.createElement('section'); inventory.className = 'dev-bench-inventory';
    const implementedTitle = document.createElement('h2'); implementedTitle.textContent = `Reducer-backed items (${BENCH_IMPLEMENTED.length})`;
    const implementedList = document.createElement('ul'); for (const item of BENCH_IMPLEMENTED) { const li = document.createElement('li'); li.textContent = `${item}: ${CONSUMABLE_DEFINITIONS[item].effect}`; implementedList.append(li); }
    const unavailableTitle = document.createElement('h2'); unavailableTitle.textContent = 'Retained, no-op, or unavailable';
    const unavailableList = document.createElement('ul'); for (const item of BENCH_UNAVAILABLE) { const li = document.createElement('li'); li.textContent = `${item.item}: ${item.status}`; unavailableList.append(li); }
    inventory.append(implementedTitle, implementedList, unavailableTitle, unavailableList);
    const trace = document.createElement('ol'); trace.className = 'dev-bench-trace'; trace.setAttribute('aria-label', 'Consumable action trace');
    for (const entry of controller.trace.slice(0, 12)) { const li = document.createElement('li'); li.textContent = entry; trace.append(li); }
    const preview = renderPreviewBoard(controller.run);
    const previewLegend = document.createElement('p'); previewLegend.className = 'dev-bench-preview-legend'; previewLegend.textContent = 'Preview markers: T tempered · G glass · P plastic · A ancient · M magnetic · R Red Head or Rainbow aura · L laminated aura · N natural aura. The board is display-only.';
    host.append(warning, controls, preview, previewLegend, status, inventory, trace);
  };
  render();
}
