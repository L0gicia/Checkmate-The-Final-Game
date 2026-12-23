import { describe, expect, it } from 'vitest';
import { createAnteRun, useConsumable } from '../src/roguelike/anteRun';

describe('Apocalypse one-use creation transaction', () => {
  it('creates two fresh identities with copied modifiers at distinct legal squares atomically', () => {
    const base = createAnteRun('apocalypse', 'prep');
    const army = { ...base.army, pieces: { ...base.army.pieces, 'white:r:a1': { ...base.army.pieces['white:r:a1'], editionId: 'glass' as const, auraId: 'laminated' as const } } };
    const run = { ...base, army, consumables: ['Cards of Chess: Apocalypse' as const] };
    const failed = useConsumable(run, 0, ['white:r:a1', 'a3', 'a3']);
    expect(failed.army).toBe(army);
    expect(failed.consumables).toEqual(run.consumables);
    const created = useConsumable(run, 0, ['white:r:a1', 'a3', 'b3'], true);
    expect(created.consumables).toEqual([]);
    const clones = Object.values(created.army.pieces).filter((piece) => piece.provenance === 'clone');
    expect(clones).toHaveLength(2);
    expect(new Set(clones.map((piece) => piece.id)).size).toBe(2);
    expect(clones).toEqual(expect.arrayContaining([expect.objectContaining({ editionId: 'glass', auraId: 'laminated', status: 'deployed' })]));
    expect(created.army.lineup.a3).toBeTruthy(); expect(created.army.lineup.b3).toBeTruthy();
    expect(useConsumable(created, 0, ['white:r:a1', 'c3', 'd3'])).toBe(created);
  });
  it('does not partially create when capacity would be exceeded', () => {
    const base = createAnteRun('apocalypse-full', 'prep');
    const pieces = { ...base.army.pieces }; const lineup = { ...base.army.lineup };
    for (let rank = 3; rank <= 3; rank++) for (let file = 0; file < 8; file++) {
      const square = `${String.fromCharCode(97 + file)}${rank}` as keyof typeof lineup;
      const id = `filler:${square}`;
      pieces[id] = { id, type: 'n', baseChips: 4, modifierIds: [], status: 'deployed', acquisitionPrice: 1, sellPrice: 0, provenance: 'starter' };
      lineup[square] = id;
    }
    const army = { ...base.army, pieces, lineup, rosterCapacity: 24 };
    const run = { ...base, army, consumables: ['Cards of Chess: Apocalypse' as const] };
    const before = JSON.stringify(army);
    const failed = useConsumable(run, 0, ['white:r:a1', 'a3', 'b3']);
    expect(JSON.stringify(failed.army)).toBe(before);
    expect(failed.consumables).toEqual(run.consumables);
  });
});
