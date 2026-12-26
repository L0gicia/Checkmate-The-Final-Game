import { CHECK_CATEGORIES } from '../roguelike/checkScore';
import {
  CONSUMABLE_DEFINITIONS, catalogStatusFor, createAnteRun,
  type AnteRun, type Consumable,
} from '../roguelike/anteRun';
import { MASTER_CARD_DEFINITIONS, type MasterCardId } from '../roguelike/scoreEngine';

type SetField = 'cash' | 'moves' | 'checks' | 'score';
type DevCommand =
  | { kind: 'help' }
  | { kind: 'status' }
  | { kind: 'reset'; seed: string }
  | { kind: 'set'; field: SetField; value: number }
  | { kind: 'level'; category: string; value: number }
  | { kind: 'give'; family: 'mc' | 'consumable'; id: string };

export interface DevCommandResult {
  run: AnteRun;
  resetBoard: boolean;
  output: string;
}

const isMasterCardId = (id: string): id is MasterCardId => Object.hasOwn(MASTER_CARD_DEFINITIONS, id);
const isConsumableId = (id: string): id is Consumable => Object.hasOwn(CONSUMABLE_DEFINITIONS, id);

export function parseDevTestCommand(input: string): DevCommand | null {
  const text = input.trim();
  if (text === 'help') return { kind: 'help' };
  if (text === 'status') return { kind: 'status' };
  let match = /^reset ([A-Za-z0-9][A-Za-z0-9._-]{0,47})$/.exec(text);
  if (match) return { kind: 'reset', seed: match[1] };
  match = /^set (cash|moves|checks|score) ([0-9]{1,7})$/.exec(text);
  if (match) return { kind: 'set', field: match[1] as SetField, value: Number(match[2]) };
  match = /^level "([^"\r\n]{1,48})" ([0-9]{1,2})$/.exec(text);
  if (match) return { kind: 'level', category: match[1], value: Number(match[2]) };
  match = /^give (mc) ([A-Za-z0-9-]{1,40})$/.exec(text);
  if (match) return { kind: 'give', family: 'mc', id: match[2] };
  match = /^give (consumable) "([^"\r\n]{1,80})"$/.exec(text);
  if (match) return { kind: 'give', family: 'consumable', id: match[2] };
  return null;
}

export function devTestHelp(): string {
  const masters = Object.keys(MASTER_CARD_DEFINITIONS).filter((id) => catalogStatusFor(id).status === 'eligible');
  const consumables = Object.keys(CONSUMABLE_DEFINITIONS).filter((id) => catalogStatusFor(id).status === 'eligible');
  return [
    'DEVELOPMENT ONLY · nonpersistent full-game test state',
    'help | status | reset <seed>',
    'set cash <0..999999> | set moves <0..50> | set checks <0..4> | set score <0..1000000>',
    'level "<exact category>" <1..99> (Capture Bonus is also valid)',
    'give mc <exact-id> | give consumable "<exact-id>"',
    `Approved Master Card IDs: ${masters.join(', ') || 'none'}`,
    `Approved consumable IDs: ${consumables.map((id) => `"${id}"`).join(', ') || 'none'}`,
    'Commands change only this in-memory dev run. No normal player save is read or written.',
  ].join('\n');
}

function formatStatus(run: AnteRun): string {
  return [
    `DEV scratch · seed ${run.seed}`,
    `Ante ${run.ante} · encounter ${run.encounterIndex + 1} · ${run.match} · phase ${run.phase}`,
    `Cash $${run.cash} · score ${run.score}/${run.goal} · checks ${run.checksLeft}/4 · moves ${run.movesLeft}/50`,
    `Master Cards [${run.masterCards.map((card) => card.cardId).join(', ') || 'none'}]`,
    `Consumables [${run.consumables.join(', ') || 'none'}]`,
  ].join('\n');
}

const rejected = (run: AnteRun, output: string): DevCommandResult => ({ run, resetBoard: false, output: `Rejected: ${output}` });

export function applyDevTestCommand(run: AnteRun, input: string): DevCommandResult {
  const command = parseDevTestCommand(input);
  if (!command) return rejected(run, 'command does not match the dev test grammar. Type help.');
  if (command.kind === 'help') return { run, resetBoard: false, output: devTestHelp() };
  if (command.kind === 'status') return { run, resetBoard: false, output: formatStatus(run) };
  if (command.kind === 'reset') {
    const next = { ...createAnteRun(command.seed, 'prep'), message: 'Development-only nonpersistent test state. No normal player save is read or written.' };
    return { run: next, resetBoard: true, output: `Reset to a legal Ante 1 prep run with explicit seed ${command.seed}.` };
  }
  if (command.kind === 'set') {
    const max = command.field === 'cash' ? 999_999 : command.field === 'moves' ? 50 : command.field === 'checks' ? 4 : 1_000_000;
    if (!Number.isSafeInteger(command.value) || command.value < 0 || command.value > max) return rejected(run, `${command.field} must be between 0 and ${max}.`);
    if (command.field === 'cash') return { run: { ...run, cash: command.value, message: 'Development-only cash value set; no transaction or payout occurred.' }, resetBoard: false, output: `Dev cash set to $${command.value}; no purchase or payout occurred.` };
    if (command.field === 'moves') return { run: { ...run, movesLeft: command.value, message: 'Development-only move count set.' }, resetBoard: false, output: `Dev moves remaining set to ${command.value}.` };
    if (command.field === 'checks') return { run: { ...run, checksLeft: command.value, message: 'Development-only check count set.' }, resetBoard: false, output: `Dev checks remaining set to ${command.value}.` };
    return { run: { ...run, score: command.value, message: 'Development-only score value set; no score event occurred.' }, resetBoard: false, output: `Dev score set to ${command.value}; no score event occurred.` };
  }
  if (command.kind === 'level') {
    const validCategory = command.category === 'Capture Bonus' || CHECK_CATEGORIES.some((category) => category.name === command.category);
    if (!validCategory) return rejected(run, `unknown approved check category: ${command.category}.`);
    if (!Number.isSafeInteger(command.value) || command.value < 1 || command.value > 99) return rejected(run, 'level must be between 1 and 99.');
    return { run: { ...run, levels: { ...run.levels, [command.category]: command.value }, message: `Development-only ${command.category} level set to ${command.value}.` }, resetBoard: false, output: `Dev level set: ${command.category} = ${command.value}.` };
  }
  if (command.family === 'mc') {
    if (!isMasterCardId(command.id) || catalogStatusFor(command.id).status !== 'eligible') return rejected(run, `Master Card ID is not source/owner-eligible: ${command.id}.`);
    if (run.masterCards.length >= 5) return rejected(run, 'Master Card capacity is full (5/5).');
    if (run.masterCards.some((card) => card.cardId === command.id)) return rejected(run, `Master Card already held: ${command.id}.`);
    let serial = 1;
    let id = `dev:${run.seed}:${command.id}:${serial}`;
    while (run.masterCards.some((card) => card.id === id)) { serial += 1; id = `dev:${run.seed}:${command.id}:${serial}`; }
    return { run: { ...run, masterCards: [...run.masterCards, { id, cardId: command.id }], message: `Development-only grant: ${command.id}; no purchase occurred.` }, resetBoard: false, output: `Dev grant added ${command.id} as ${id}; no charge or RNG draw.` };
  }
  if (!isConsumableId(command.id) || catalogStatusFor(command.id).status !== 'eligible') return rejected(run, `consumable ID is not source/owner-eligible: ${command.id}.`);
  if (run.consumables.length >= 2) return rejected(run, 'Held-consumable capacity is full (2/2).');
  const serial = run.nextHeldConsumableSerial;
  const heldId = `dev:${run.seed}:held:${serial}`;
  if (run.heldConsumableIds.includes(heldId)) return rejected(run, 'Dev held-card identity already exists; reset before reusing it.');
  return { run: {
    ...run,
    consumables: [...run.consumables, command.id],
    heldConsumableIds: [...run.heldConsumableIds, heldId],
    nextHeldConsumableSerial: serial + 1,
    message: `Development-only grant: ${command.id}; no purchase occurred.`,
  }, resetBoard: false, output: `Dev grant added "${command.id}" as ${heldId}; no charge or RNG draw.` };
}

export function mountFullGameTestConsole(host: HTMLElement, onCommand: (input: string) => string): void {
  const style = document.createElement('style');
  style.textContent = '.dev-full-test-console{margin:18px 0;padding:16px;background:#252b26;border:2px dashed #d7a750;color:#f1eee4}.dev-full-test-console h2{margin:0 0 7px;color:#f0d78e;font:500 1.2rem Georgia,serif}.dev-full-test-console p{line-height:1.45}.dev-full-test-console form{display:flex;gap:8px;flex-wrap:wrap}.dev-full-test-console input{flex:1 1 360px;min-height:44px;padding:9px 12px;background:#121713;color:#f3f4ee;border:1px solid #76816e;font:inherit}.dev-full-test-console button{min-height:44px;padding:9px 14px;background:#34493e;color:#fff5d8;border:1px solid #c2a256;font:inherit;font-weight:700}.dev-full-test-console pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:12px;background:#101512;border:1px solid #56634f;color:#e6e9dc;font:500 .82rem/1.5 ui-monospace,monospace}';
  host.append(style);
  const panel = document.createElement('aside'); panel.className = 'dev-full-test-console'; panel.setAttribute('aria-labelledby', 'dev-full-test-title');
  const heading = document.createElement('h2'); heading.id = 'dev-full-test-title'; heading.textContent = 'Developer test controls · nonpersistent scratch run';
  const note = document.createElement('p'); note.textContent = 'DEVELOPMENT ONLY. Commands alter synthetic in-memory state, never the normal player save. Purchases, scoring, and gameplay effects still use the visible game reducers.';
  const form = document.createElement('form');
  const label = document.createElement('label'); label.htmlFor = 'dev-full-test-command'; label.textContent = 'Command';
  const input = document.createElement('input'); input.id = 'dev-full-test-command'; input.autocomplete = 'off'; input.spellcheck = false; input.placeholder = 'Type help for the validated command grammar';
  const submit = document.createElement('button'); submit.type = 'submit'; submit.textContent = 'Run dev command';
  const output = document.createElement('pre'); output.setAttribute('role', 'status'); output.setAttribute('aria-live', 'polite'); output.textContent = devTestHelp();
  form.append(label, input, submit);
  form.addEventListener('submit', (event) => { event.preventDefault(); output.textContent = onCommand(input.value); input.value = ''; input.focus(); });
  panel.append(heading, note, form, output); host.append(panel);
}
