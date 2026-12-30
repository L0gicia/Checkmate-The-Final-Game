import { seededValue } from './seeded';

export type TicketId = 'check-thusiast' | 'mate-thusiast' | 'collector' | 'commissioner'
  | 'distributor' | 'manufacturer' | 'trader' | 'corporate' | 'glutton' | 'stasher'
  | 'backend' | 'hacker' | 'empty-score-sheet' | 'prodigy-from-the-ashes'
  | 'move-thusiast' | 'pawn-thusiast' | 'disabler' | 'crippler' | 'chess-psychic' | 'check-theorist'
  | 'time-machine' | 'skynets-time-displacement-equipment';
export interface TicketDefinition {
  readonly id: TicketId;
  readonly name: string;
  readonly upgradeOf?: TicketId;
  readonly price: 10;
  readonly description: string;
}
export const TICKET_DEFINITIONS: readonly TicketDefinition[] = [
  { id: 'check-thusiast', name: 'Check-thusiast', price: 10, description: '+1 permanent check per encounter (except One-Check).' },
  { id: 'mate-thusiast', name: 'Mate-thusiast', upgradeOf: 'check-thusiast', price: 10, description: '+1 more permanent check per encounter (except One-Check).' },
  { id: 'collector', name: 'Collector', price: 10, description: '+1 held consumable slot.' },
  { id: 'commissioner', name: 'Commissioner', upgradeOf: 'collector', price: 10, description: '+1 more held consumable slot.' },
  { id: 'distributor', name: 'Distributor', price: 10, description: '+1 ordinary market offer slot in future shops.' },
  { id: 'manufacturer', name: 'Manufacturer', upgradeOf: 'distributor', price: 10, description: '+1 more ordinary market offer slot in future shops.' },
  { id: 'trader', name: 'Trader', price: 10, description: '25% off positive merchandise prices (rounded down, minimum $1).' },
  { id: 'corporate', name: 'Corporate', upgradeOf: 'trader', price: 10, description: 'Total merchandise discount becomes 50% (not compounded).' },
  { id: 'glutton', name: 'Glutton', price: 10, description: 'Raises the per-match interest cap to $10.' },
  { id: 'stasher', name: 'Stasher', upgradeOf: 'glutton', price: 10, description: 'Raises the per-match interest cap to $20.' },
  { id: 'backend', name: 'Backend', price: 10, description: 'Reduces the base shop reroll price by $2 (floor $0).' },
  { id: 'hacker', name: 'Hacker', upgradeOf: 'backend', price: 10, description: 'Reduces the base shop reroll price by $2 more (floor $0).' },
  { id: 'empty-score-sheet', name: 'Empty Score Sheet', price: 10, description: 'No direct bonus.' },
  { id: 'prodigy-from-the-ashes', name: 'Prodigy from the Ashes', upgradeOf: 'empty-score-sheet', price: 10, description: '+1 permanent Master Card slot.' },
  { id: 'move-thusiast', name: 'Move-thusiast', price: 10, description: '+10 moves to each future encounter allowance. The Fifty-Move Rule stays capped at 50.' },
  { id: 'pawn-thusiast', name: 'Pawn-thusiast', upgradeOf: 'move-thusiast', price: 10, description: '+10 more moves to each future encounter allowance. The Fifty-Move Rule stays capped at 50.' },
  { id: 'disabler', name: 'The Disabler', price: 10, description: 'Before a Boss starts, pay $10 to reroll it once per ante within its tier.' },
  { id: 'crippler', name: 'The Crippler', upgradeOf: 'disabler', price: 10, description: 'Before a Boss starts, pay $10 per reroll with no per-ante limit within its tier.' },
  { id: 'chess-psychic', name: 'Chess Psychic', price: 10, description: 'Evolution Packs guarantee the most-played eligible Chessvolution study.' },
  { id: 'check-theorist', name: 'Check Theorist', upgradeOf: 'chess-psychic', price: 10, description: 'Evolution Packs keep the Chess Psychic guarantee; each held study matching a scored check multiplies Mult by ×1.5.' },
  { id: 'time-machine', name: 'Time Machine', price: 10, description: 'Lower effective difficulty Ante by 1 and permanently reduce future check allowance by 1. Physical encounter order is unchanged.' },
  { id: 'skynets-time-displacement-equipment', name: 'Skynet’s Time Displacement Equipment', upgradeOf: 'time-machine', price: 10, description: 'Lower effective difficulty Ante by 1 more and permanently reduce future White moves by 10. Retains Time Machine’s check penalty.' },
];
const byId = new Map(TICKET_DEFINITIONS.map((ticket) => [ticket.id, ticket]));
export function ticketDefinition(id: string | null | undefined): TicketDefinition | null { return id ? byId.get(id as TicketId) ?? null : null; }
export function eligibleTicketIds(owned: readonly TicketId[]): TicketId[] {
  const held = new Set(owned);
  return TICKET_DEFINITIONS.filter((ticket) => !held.has(ticket.id) && (!ticket.upgradeOf || held.has(ticket.upgradeOf))).map((ticket) => ticket.id);
}
export function ticketOfferFor(seed: string, ante: number, owned: readonly TicketId[]): TicketId | null {
  const eligible = eligibleTicketIds(owned);
  if (!eligible.length) return null;
  return eligible[Math.floor(seededValue(seed, 'ticket', ante) * eligible.length)];
}
export const consumableCapacityFor = (owned: readonly TicketId[]) => 2 + Number(owned.includes('collector')) + Number(owned.includes('commissioner'));
export const masterCardCapacityFor = (owned: readonly TicketId[]) => 5 + Number(owned.includes('prodigy-from-the-ashes'));
export const ordinaryShopSlotsFor = (owned: readonly TicketId[]) => 2 + Number(owned.includes('distributor')) + Number(owned.includes('manufacturer'));
export const interestCapFor = (owned: readonly TicketId[]) => owned.includes('stasher') ? 20 : owned.includes('glutton') ? 10 : 5;
export const checkAllowanceBonusFor = (owned: readonly TicketId[]) => Number(owned.includes('check-thusiast')) + Number(owned.includes('mate-thusiast'));
export const moveAllowanceBonusFor = (owned: readonly TicketId[]) => 10 * (Number(owned.includes('move-thusiast')) + Number(owned.includes('pawn-thusiast')));
export const timeMachineCheckPenaltyFor = (owned: readonly TicketId[]) => Number(owned.includes('time-machine')) + Number(owned.includes('skynets-time-displacement-equipment'));
export const skynetMovePenaltyFor = (owned: readonly TicketId[]) => 10 * Number(owned.includes('skynets-time-displacement-equipment'));
export const effectiveAnteReductionFor = (owned: readonly TicketId[]) => Number(owned.includes('time-machine')) + Number(owned.includes('skynets-time-displacement-equipment'));
export const rerollBaseCostFor = (owned: readonly TicketId[]) => Math.max(0, 5 - 2 * (Number(owned.includes('backend')) + Number(owned.includes('hacker'))));
export function ticketMerchandisePrice(price: number, owned: readonly TicketId[]): number {
  if (price <= 0 || !owned.includes('trader')) return price;
  return Math.max(1, Math.floor(price * (owned.includes('corporate') ? 0.5 : 0.75)));
}
