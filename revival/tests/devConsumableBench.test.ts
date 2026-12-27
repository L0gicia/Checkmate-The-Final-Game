import { describe, expect, it } from 'vitest';
import { BENCH_IMPLEMENTED, BENCH_UNAVAILABLE } from '../src/dev/consumableBench';
import { createAnteRun, useConsumable, type AnteRun, type Consumable } from '../src/roguelike/anteRun';

function held(item: Consumable): AnteRun {
  const base = createAnteRun('dev-consumable-bench-v1', 'prep');
  return { ...base, consumables: [item], heldConsumableIds: ['bench-held:test'], nextHeldConsumableSerial: 1 };
}

function targetFor(item: Consumable): string | readonly string[] | undefined {
  if (item === 'Cards of Chess: Apocalypse') return ['white:r:a1', 'a3', 'b3'];
  if (item === 'Recruitment: Tempered Rook') return 'a3';
  if (['Chaturanga: Tempered Training', 'Chaturanga: Laminated Polish', 'Chaturanga: The Princess', 'Chaturanga: Pollution', 'Chaturanga: The Wheat and Chessboard Problem', 'Chaturanga: King Shirham', 'Chaturanga: The Turk', 'Cards of Chess: Deja Vu', 'Cards of Chess: Gold', 'Cards of Chess: Sacrifice!', 'Cards of Chess: Talent'].includes(item)) return 'white:r:a1';
  return undefined;
}

function expectExactOutcome(item: Consumable, before: AnteRun, after: AnteRun): void {
  const studyLevels: Partial<Record<Consumable, string>> = {
    'Chessvolution: Chaturanji Study': 'Direct Check', 'Chessvolution: Courier Chess Study': 'Double Check',
    'Chessvolution: Shatranj Study': 'Discovered Check', 'Chessvolution: Xiangqi Study': 'Promotion Check',
    'Chessvolution: Shogi Study': 'Castling Check', 'Chessvolution: Makruk Study': 'Cross Check',
    'Chessvolution: Sittuyin Study': 'En Passant Check', 'Chaturanga: Direct Study': 'Direct Check',
  };
  const level = studyLevels[item];
  if (level) expect(after.levels, item).toMatchObject({ [level]: 2 });
  if (item === 'Chessvolution: Chaturanga Study') {
    expect(after.levels, item).toMatchObject({ 'Capture Bonus': 2 });
    expect(after.levels['Capture Check']).toBeUndefined();
  }
  if (item === 'Chessvolution: Chaturanga') expect(after.levels, item).toMatchObject({ 'Capture Bonus': 2, 'Capture Check': 2 });
  if (item === 'Chaturanga: Knight Drill') expect(after.permanentPieceChipBonus, item).toEqual({ rook: 0, knight: 2 });
  if (item === 'Chaturanga: Tempered Training') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ editionId: 'tempered', type: 'r', status: 'deployed' });
  if (item === 'Chaturanga: Laminated Polish') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ auraId: 'laminated', type: 'r', status: 'deployed' });
  if (item === 'Chaturanga: The Princess') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ editionId: 'glass', type: 'r', status: 'deployed' });
  if (item === 'Chaturanga: Pollution') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ editionId: 'plastic', type: 'r', status: 'deployed' });
  if (item === 'Chaturanga: The Wheat and Chessboard Problem') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ editionId: 'ancient', type: 'r', status: 'deployed' });
  if (item === 'Chaturanga: King Shirham') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ editionId: 'gold', type: 'r', status: 'deployed' });
  if (item === 'Chaturanga: The Turk') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ editionId: 'metal', type: 'r', status: 'deployed' });
  if (item === 'Cards of Chess: Deja Vu') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ headId: 'red', type: 'r', status: 'deployed' });
  if (item === 'Cards of Chess: Sacrifice!') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ headId: 'purple', type: 'r', status: 'deployed' });
  if (item === 'Cards of Chess: Talent') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ headId: 'blue', type: 'r', status: 'deployed' });
  if (item === 'Cards of Chess: Gold') expect(after.army.pieces['white:r:a1'], item).toMatchObject({ headId: 'gold', type: 'r', status: 'deployed' });
  if (item === 'Cards of Chess: Greed') {
    const destroyed = after.army.destroyedIds.filter((id) => !before.army.destroyedIds.includes(id)).sort();
    expect(destroyed, item).toHaveLength(3);
    expect(after.cash, item).toBe(before.cash + 25);
    expect(after.randomCounters.effects, item).toBe((before.randomCounters.effects ?? 0) + 3);
    for (const id of destroyed) {
      expect(after.army.pieces[id], `${item} ${id}`).toMatchObject({ status: 'destroyed' });
      expect(after.army.pieces[id].type, `${item} ${id}`).not.toBe('k');
      expect(Object.values(after.army.lineup), `${item} ${id}`).not.toContain(id);
      expect(after.message, item).toContain(id);
    }
  }
  if (item === 'Cards of Chess: Apocalypse') {
    const created = Object.values(after.army.pieces).filter((piece) => !before.army.pieces[piece.id]);
    expect(created, item).toHaveLength(2);
    expect(new Set(created.map((piece) => piece.id)).size, item).toBe(2);
    expect(after.army.lineup.a3, item).toBe(created[0].id);
    expect(after.army.lineup.b3, item).toBe(created[1].id);
    for (const piece of created) expect(piece, item).toMatchObject({ type: 'r', status: 'deployed', provenance: 'clone' });
    expect(after.cash, item).toBe(before.cash);
  }
  if (item === 'Recruitment: Tempered Rook') {
    const created = Object.values(after.army.pieces).find((piece) => !before.army.pieces[piece.id]);
    expect(created, item).toMatchObject({ id: 'piece:17', type: 'r', baseChips: 5, editionId: 'tempered', status: 'deployed', acquisitionPrice: 8, sellPrice: 4 });
    expect(after.army.lineup.a3, item).toBe('piece:17');
    expect(after.cash, item).toBe(before.cash);
  }
  const strategies: Partial<Record<Consumable, string>> = {
    'Strategy: Rook Tempering': 'rook-tempering', 'Strategy: Knight Drill': 'knight-drill',
    'Strategy: File Scholar': 'file-scholar', 'Strategy: Capture Focus': 'capture-focus',
  };
  if (strategies[item]) expect(after.masterCards, item).toEqual([expect.objectContaining({ cardId: strategies[item] })]);
  if (item !== 'Cards of Chess: Greed') expect(after.cash, item).toBe(before.cash);
}

describe('development consumable bench', () => {
  it('covers each currently reducer-backed consumable with a real committed use', () => {
    expect(BENCH_IMPLEMENTED.length).toBe(19);
    for (const [index, item] of BENCH_IMPLEMENTED.entries()) {
      const before = held(item);
      const target = targetFor(item);
      const used = useConsumable(before, 'bench-held:test', target, true, `bench-test:${index}`, 'bench-held:test');
      expect(used, item).not.toBe(before);
      expect(used.consumables, item).toEqual([]);
      expect(used.processedEventIds, item).toContain(`bench-test:${index}`);
      expect(used.message, item).not.toContain('no-op');
      expectExactOutcome(item, before, used);
      expect(useConsumable(used, 'bench-held:test', target, true, `bench-test:${index}`, 'bench-held:test'), item).toBe(used);
    }
  });

  it('lists legacy or unresolved inventory distinctly from working cards', () => {
    expect(BENCH_UNAVAILABLE.map(({ item }) => item)).toEqual(expect.arrayContaining([
      'Chaturanga: Capture Study', 'Cards of Chess: Sacrifice Pair',
      'Cards of Chess: Sacrifice Trio', 'Recruitment: Reserve Knight',
    ]));
  });

  it('rejects blocked phase, wrong held instance, invalid target and unconfirmed Apocalypse without consuming the card', () => {
    const targeted = held('Chaturanga: Tempered Training');
    expect(useConsumable(targeted, 'bench-held:test', 'missing-piece', true, 'invalid-target', 'bench-held:test')).toMatchObject({ army: targeted.army, cash: targeted.cash, consumables: targeted.consumables, heldConsumableIds: targeted.heldConsumableIds });
    expect(useConsumable(targeted, 'wrong-id', 'white:r:a1', true, 'wrong-instance')).toBe(targeted);
    const blocked = { ...targeted, phase: 'lost' as const };
    expect(useConsumable(blocked, 'bench-held:test', 'white:r:a1', true, 'blocked-phase', 'bench-held:test')).toMatchObject({ army: blocked.army, cash: blocked.cash, consumables: blocked.consumables, heldConsumableIds: blocked.heldConsumableIds });
    const apocalypse = held('Cards of Chess: Apocalypse');
    const invalidApocalypse = useConsumable(apocalypse, 'bench-held:test', ['white:r:a1', 'a3', 'a3'], true, 'same-square', 'bench-held:test');
    expect(invalidApocalypse).toMatchObject({ army: apocalypse.army, cash: apocalypse.cash, consumables: apocalypse.consumables, heldConsumableIds: apocalypse.heldConsumableIds, processedEventIds: apocalypse.processedEventIds });
    expect(useConsumable(apocalypse, 'bench-held:test', ['white:r:a1', 'a3', 'b3'], false, 'not-confirmed', 'bench-held:test')).toMatchObject({ army: apocalypse.army, cash: apocalypse.cash, consumables: apocalypse.consumables, heldConsumableIds: apocalypse.heldConsumableIds });
  });

  it('marks Capture Study as a reducer no-op and preserves the held legacy card', () => {
    const legacy = held('Chaturanga: Capture Study');
    expect(useConsumable(legacy, 'bench-held:test', undefined, true, 'capture-study-noop', 'bench-held:test')).toMatchObject({ army: legacy.army, cash: legacy.cash, consumables: legacy.consumables, heldConsumableIds: legacy.heldConsumableIds });
  });

  it('keeps unresolved legacy items held without changing roster or cash', () => {
    for (const item of ['Cards of Chess: Sacrifice!', 'Cards of Chess: Sacrifice Pair', 'Cards of Chess: Sacrifice Trio', 'Recruitment: Reserve Knight'] as const) {
      const before = held(item);
      const after = useConsumable(before, 'bench-held:test', undefined, true, `unresolved:${item}`, 'bench-held:test');
      expect(after.army, item).toEqual(before.army);
      expect(after.cash, item).toBe(before.cash);
      expect(after.consumables, item).toEqual([item]);
      expect(after.heldConsumableIds, item).toEqual(['bench-held:test']);
      expect(after.processedEventIds, item).not.toContain(`unresolved:${item}`);
    }
  });
});
