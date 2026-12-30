import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { applyDevTestCommand, devTestHelp, parseDevTestCommand } from '../src/dev/fullGameTestConsole';
import { shouldReadPlayerSave } from '../src/dev/fullGameTestIsolation';
import { CONSUMABLE_HAND_CAPACITY, createAnteRun, scorePlayerCheck, useConsumable } from '../src/roguelike/anteRun';
import { validateArmy } from '../src/roguelike/army';

describe('development-only full-game test controls', () => {
  it('does not read the player save for either isolated dev scratch route', () => {
    expect(shouldReadPlayerSave(false, false)).toBe(true);
    expect(shouldReadPlayerSave(true, false)).toBe(false);
    expect(shouldReadPlayerSave(false, true)).toBe(false);
  });

  it('has a strict command grammar and rejects eval, unknown IDs and unsupported effects', () => {
    expect(parseDevTestCommand('set cash 20')).toEqual({ kind: 'set', field: 'cash', value: 20 });
    expect(parseDevTestCommand('give mc file-scholar')).toEqual({ kind: 'give', family: 'mc', id: 'file-scholar' });
    expect(parseDevTestCommand('spawn q d3')).toMatchObject({ kind: 'spawn-type', type: 'q', square: 'd3' });
    const run = createAnteRun('dev-console-reject', 'prep');
    for (const input of ['eval("1+1")', 'set phase playing', 'give mc file-scholar', 'give mc magnus-carlsen', 'give consumable "Chaturanga: Laminated Polish"', 'set cash -1']) {
      const result = applyDevTestCommand(run, input);
      expect(result.run).toBe(run);
      expect(result.output).toContain('Rejected:');
    }
    expect(devTestHelp()).toContain('Approved Master Card IDs: rook-tempering, knight-drill, true-pawn, true-bishop, true-queen, false-pawn, false-knight, false-bishop, false-rook, false-queen, praggnanandhaa-r, judit-polgar, ian-nepomniatchi, mikhail-botvinnik, vladimir-kramnik, bobby-fischer, tigran-petrosian, boris-spassky, emanuel-lasker, alexander-alekhine, hou-yifan, anatoly-karpov, wesley-so, mikhail-tal, paul-morphy, fabiano-caruana, alireza-firouzja, tempo, sharp-eye, direct-pressure, hidden-blade, twin-strike, captured-spoils, quiet-check, pawns-ambition, drawbridge, checkmate-flourish, light-square-maestro, dark-square-maestro, even-tempo, odd-tempo');
    expect(devTestHelp()).not.toContain('file-scholar');
    expect(devTestHelp()).not.toContain('Legendary');
    const roster = applyDevTestCommand(run, 'give mc true-pawn');
    const copier = applyDevTestCommand(roster.run, 'give mc praggnanandhaa-r');
    expect(copier.run.masterCards.map((card) => card.cardId)).toEqual(['true-pawn', 'praggnanandhaa-r']);
    expect(copier.output).toContain('no charge or RNG draw');
    for (const id of ['pawns-ambition', 'drawbridge', 'checkmate-flourish', 'light-square-maestro', 'dark-square-maestro', 'even-tempo', 'odd-tempo', 'ian-nepomniatchi', 'evolutionary-scholar', 'opening-book', 'checkmate-collector', 'shopkeepers-favor', 'castle-keep', 'promotion-march', 'double-stamp', 'shatter-insurance']) {
      const trialGrant = applyDevTestCommand(run, `give mc ${id}`);
      expect(trialGrant.run.masterCards.map((card) => card.cardId)).toEqual([id]);
      expect(trialGrant.output).toContain(`added ${id}`);
    }
  });

  it('resets to a legal seeded prep board and scalar commands preserve board IDs and RNG', () => {
    const starting = createAnteRun('dev-console-start', 'prep');
    const reset = applyDevTestCommand(starting, 'reset legal-seed-42');
    expect(reset.resetBoard).toBe(true);
    expect(reset.run.seed).toBe('legal-seed-42');
    expect(reset.run.encounterStartFen).toBe(createAnteRun('legal-seed-42', 'prep').encounterStartFen);
    expect(new Chess(reset.run.encounterStartFen).isCheck()).toBe(false);
    expect(validateArmy(reset.run.army)).toMatchObject({ valid: true });
    const configured = applyDevTestCommand(reset.run, 'set cash 125');
    expect(configured.run.cash).toBe(125);
    expect(configured.run.boardIds).toEqual(reset.run.boardIds);
    expect(configured.run.encounterStartFen).toBe(reset.run.encounterStartFen);
    expect(configured.run.randomCounters).toEqual(reset.run.randomCounters);
    expect(applyDevTestCommand(configured.run, 'set moves 51').run.movesLeft).toBe(51);
    expect(applyDevTestCommand(configured.run, 'set moves 100').run.movesLeft).toBe(100);
  });

  it('grants exact eligible cards with stable identities and leaves their effects to normal reducers', () => {
    const base = createAnteRun('dev-console-effects', 'prep');
    const rook = applyDevTestCommand(base, 'give mc rook-tempering').run;
    const knight = applyDevTestCommand(rook, 'give mc knight-drill').run;
    expect(knight.masterCards.map((card) => card.cardId)).toEqual(['rook-tempering', 'knight-drill']);
    expect(new Set(knight.masterCards.map((card) => card.id)).size).toBe(2);
    expect(knight.cash).toBe(base.cash);
    const score = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, undefined, undefined, [rook.masterCards[0]]);
    expect(score?.total).toBe(30);

    const wholeCheck = applyDevTestCommand(base, 'give mc tempo').run;
    const wholeScore = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, undefined, undefined, wholeCheck.masterCards);
    expect(wholeScore?.operations.filter((operation) => operation.phase === 'whole-check')).toMatchObject([{ sourceId: expect.stringContaining('tempo'), kind: 'add-multiplier', afterMultiplier: 4 }]);
    for (const id of ['first-strike', 'closing-blow', 'opening-salvo', 'patience', 'center-control', 'edge-raider', 'enemy-territory', 'long-shot', 'point-blank-check', 'knight-on-the-rim', 'interest-keeper', 'aura-polish', 'fragile-flair', 'plastic-fantastic', 'packed-satchel', 'fianchetto-watch', 'connected-rooks', 'passed-pawn-pride', 'minor-piece-harmony', 'heavy-artillery', 'full-ranks', 'pawn-shield', 'royal-escort', 'scholars-lesson', 'rush-to-judgment', 'pawn-gambit', 'material-edge', 'pawn-broker', 'check-tax', 'capture-rebate', 'bargain-hunter', 'tempo-gainer', 'patient-setup', 'overtime', 'battery-alignment', 'crossfire', 'en-passant-specialist', 'twin-notation', 'golden-ledger', 'empty-throne', 'consumable-hoarder', 'high-roller', 'boss-slayer', 'open-file-highway', 'long-diagonal', 'kings-march', 'pawn-storm', 'lacquer-master', 'verdant-grove', 'mod-collector', 'glass-resonance', 'crimson-echo', 'polymer-press', 'pure-ivory', 'layered-craft', 'two-pigs-on-the-seventh', 'position-matters', 'patron-of-the-arts', 'apocalypse-prophet', 'minimalist-army', 'center-anchor', 'color-complex', 'smothered-crown', 'forked-tongue', 'skewer-line', 'pin-and-win', 'back-rank-guillotine', 'ian-nepomniatchi']) {
      const granted = applyDevTestCommand(base, `give mc ${id}`);
      expect(granted.run.masterCards.at(-1)?.cardId).toBe(id);
    }

    const held = applyDevTestCommand(base, 'give consumable "Chessvolution: Chaturanji Study"').run;
    expect(held.consumables).toEqual(['Chessvolution: Chaturanji Study']);
    expect(held.heldConsumableIds[0]).toBe('dev:dev-console-effects:held:0');
    const used = useConsumable(held, 0);
    expect(used.levels['Direct Check']).toBe(2);
    expect(used.consumables).toEqual([]);
    for (const item of ['Cards of Chess: Cassia the God of Chess', 'Chaturanga: The Copier', 'Chaturanga: Spanish Royal Coffers', 'Chaturanga: Swiss Gold Reserves', 'Chaturanga: Sissa the Inventor', 'Chaturanga: Time']) {
      const granted = applyDevTestCommand(base, `give consumable "${item}"`);
      expect(granted.run.consumables).toEqual([item]);
      expect(granted.output).toContain(`added "${item}"`);
    }
  });

  it('places only legal synthetic non-king clones with fresh IDs and no charge', () => {
    const base = createAnteRun('dev-console-clone', 'prep');
    const first = applyDevTestCommand(base, 'spawn white:r:a1 a3');
    expect(first.resetBoard).toBe(true);
    expect(first.run.cash).toBe(base.cash);
    expect(first.run.army.lineup.a3).toBe('piece:17');
    expect(first.run.army.pieces['piece:17']).toMatchObject({ type: 'r', status: 'deployed', provenance: 'clone' });
    expect(validateArmy(first.run.army)).toEqual({ valid: true });
    expect(first.run.boardIds.a3).toBe('piece:17');
    expect(new Chess(first.run.encounterStartFen).isCheck()).toBe(false);
    const second = applyDevTestCommand(first.run, 'spawn white:r:a1 c3');
    expect(second.run.army.lineup.c3).toBe('piece:18');
    expect(new Set([first.run.army.lineup.a3, second.run.army.lineup.c3]).size).toBe(2);
    for (const input of ['spawn white:k:e1 a3', 'spawn white:r:a1 a1', 'spawn missing:r:a1 a3']) {
      const rejected = applyDevTestCommand(base, input);
      expect(rejected.run).toBe(base);
      expect(rejected.output).toContain('Rejected:');
    }
  });

  it('supports readable type/square setup, exact square removal, and modifier assignment without charges', () => {
    const base = createAnteRun('dev-console-square', 'prep');
    const spawned = applyDevTestCommand(base, 'spawn queen d3 edition=glass aura=rainbow head=red');
    expect(spawned.resetBoard).toBe(true);
    const id = spawned.run.army.lineup.d3!;
    expect(spawned.run.army.pieces[id]).toMatchObject({ type: 'q', provenance: 'pack', editionId: 'glass', auraId: 'rainbow', headId: 'red' });
    expect(spawned.run.cash).toBe(base.cash);
    expect(validateArmy(spawned.run.army)).toMatchObject({ valid: true });
    expect(applyDevTestCommand(spawned.run, 'list pieces').output).toContain(`d3 q ${id}`);

    const changed = applyDevTestCommand(spawned.run, 'modifier d3 head blue');
    expect(changed.run.army.pieces[id].headId).toBe('blue');
    const cleared = applyDevTestCommand(changed.run, 'modifier d3 edition clear');
    expect(cleared.run.army.pieces[id].editionId).toBeUndefined();
    const removed = applyDevTestCommand(cleared.run, 'remove d3');
    expect(removed.resetBoard).toBe(true);
    expect(removed.run.army.pieces[id].status).toBe('destroyed');
    expect(removed.run.army.lineup.d3).toBeUndefined();
    expect(validateArmy(removed.run.army)).toMatchObject({ valid: true });

    for (const input of ['spawn king d3', 'spawn pawn a1', 'spawn queen e1', 'modifier e1 head red', 'remove e1', 'remove a8', 'spawn queen c3 aura=unknown', 'spawn queen c3 head=red head=blue']) {
      expect(applyDevTestCommand(base, input).run).toBe(base);
    }
  });

  it('lists and removes only the exact held Master Card or consumable instance in scratch state', () => {
    const base = createAnteRun('dev-console-remove-held', 'prep');
    const withMaster = applyDevTestCommand(base, 'give mc true-pawn').run;
    const masterId = withMaster.masterCards[0].id;
    expect(applyDevTestCommand(withMaster, 'list inventory').output).toContain(`mc ${masterId} true-pawn`);
    const withoutMaster = applyDevTestCommand(withMaster, `remove mc ${masterId}`);
    expect(withoutMaster.run.masterCards).toEqual([]);
    expect(withoutMaster.output).toContain('Removed held Master Card');
    expect(applyDevTestCommand(withMaster, 'remove mc missing-id').run).toBe(withMaster);

    const withConsumable = applyDevTestCommand(base, 'give consumable "Chaturanga: The Princess"').run;
    const heldId = withConsumable.heldConsumableIds[0];
    expect(applyDevTestCommand(withConsumable, 'list inventory').output).toContain(`consumable ${heldId} Chaturanga: The Princess`);
    const withoutConsumable = applyDevTestCommand(withConsumable, `remove consumable ${heldId}`);
    expect(withoutConsumable.run.consumables).toEqual([]);
    expect(withoutConsumable.run.heldConsumableIds).toEqual([]);
    expect(withoutConsumable.output).toContain('Removed held consumable');
    expect(applyDevTestCommand(withConsumable, 'remove consumable missing-id').run).toBe(withConsumable);
  });

  it('jumps only to an explicitly pooled regular or final Boss through normal encounter setup', () => {
    const base = createAnteRun('dev-console-boss-jump', 'prep');
    const regular = applyDevTestCommand(base, 'jump boss the-crusader');
    expect(regular.resetBoard).toBe(true);
    expect(regular.run).toMatchObject({ encounterIndex: 2, ante: 1, match: 'Boss', phase: 'playing', boss: { id: 'the-crusader' }, moveAllowance: 100, movesLeft: 100, checksLeft: 4 });
    expect(Object.values(regular.run.boardIds).filter((id) => id.includes(':boss:the-crusader:'))).toHaveLength(4);
    const final = applyDevTestCommand(base, 'jump boss the-press');
    expect(final.run).toMatchObject({ encounterIndex: 23, ante: 8, match: 'Boss', phase: 'playing', boss: { id: 'the-press' }, goal: 750000, moveAllowance: 100, movesLeft: 100 });
    const fifty = applyDevTestCommand(base, 'jump boss the-fifty-move-rule');
    expect(fifty.run.moveAllowance).toBe(50);
    const taunter = applyDevTestCommand(base, 'jump boss the-taunter');
    expect(taunter.run).toMatchObject({ encounterIndex: 2, ante: 1, match: 'Boss', phase: 'playing', boss: { id: 'the-taunter' }, moveAllowance: 100, checksLeft: 4 });
    const punisher = applyDevTestCommand(base, 'jump boss the-punisher');
    expect(punisher.run).toMatchObject({ encounterIndex: 2, ante: 1, match: 'Boss', phase: 'playing', boss: { id: 'the-punisher' }, punisherCyclePosition: 0 });
    for (const input of ['jump boss capture-contract', 'jump boss not-a-boss', 'set moves 101']) {
      expect(applyDevTestCommand(base, input).run).toBe(base);
    }
    expect(applyDevTestCommand(final.run, 'set moves 101').run).toBe(final.run);
    expect(applyDevTestCommand(fifty.run, 'set moves 51').run).toBe(fifty.run);
    expect(applyDevTestCommand(regular.run, 'set moves 51').run.movesLeft).toBe(51);
    const oneCheck = applyDevTestCommand(base, 'jump boss the-one-check');
    expect(oneCheck.run.checksLeft).toBe(1);
    expect(applyDevTestCommand(oneCheck.run, 'set checks 2').run).toBe(oneCheck.run);
    expect(applyDevTestCommand(oneCheck.run, 'status').output).toContain('checks 1/1');
  });

  it('applies only exact source-eligible piece effects through the existing reducer', () => {
    const base = createAnteRun('dev-console-modifier', 'prep');
    const glass = applyDevTestCommand(base, 'apply "Chaturanga: The Princess" white:r:a1');
    expect(glass.run.army.pieces['white:r:a1'].editionId).toBe('glass');
    expect(glass.run.cash).toBe(base.cash);
    expect(glass.run.consumables).toEqual(base.consumables);
    const head = applyDevTestCommand(glass.run, 'apply "Cards of Chess: Deja Vu" white:n:b1');
    expect(head.run.army.pieces['white:n:b1'].headId).toBe('red');
    const ancient = applyDevTestCommand(base, 'apply "Chaturanga: The Wheat and Chessboard Problem" white:r:a1');
    expect(ancient.run.army.pieces['white:r:a1'].editionId).toBe('ancient');
    const metal = applyDevTestCommand(base, 'apply "Chaturanga: The Turk" white:r:a1');
    expect(metal.run.army.pieces['white:r:a1'].editionId).toBe('metal');
    const goldEdition = applyDevTestCommand(base, 'apply "Chaturanga: King Shirham" white:r:a1');
    expect(goldEdition.run.army.pieces['white:r:a1'].editionId).toBe('gold');
    const goldHead = applyDevTestCommand(base, 'apply "Cards of Chess: Gold" white:r:a1');
    expect(goldHead.run.army.pieces['white:r:a1'].headId).toBe('gold');
    const purpleHead = applyDevTestCommand(base, 'apply "Cards of Chess: Sacrifice!" white:n:b1');
    expect(purpleHead.run.army.pieces['white:n:b1'].headId).toBe('purple');
    const blueHead = applyDevTestCommand(base, 'apply "Cards of Chess: Talent" white:n:b1');
    expect(blueHead.run.army.pieces['white:n:b1'].headId).toBe('blue');
    const magnetic = applyDevTestCommand(base, 'modifier magnetic white:r:a1');
    expect(magnetic.run.army.pieces['white:r:a1'].editionId).toBe('magnetic');
    expect(magnetic.output).toContain('no acquisition or charge');
    const glitched = applyDevTestCommand(base, 'modifier glitched white:r:a1');
    expect(glitched.run.army.pieces['white:r:a1'].editionId).toBe('glitched');
    expect(glitched.run.cash).toBe(base.cash);
    expect(glitched.output).toContain('no acquisition or charge');
    const rainbow = applyDevTestCommand(base, 'modifier rainbow white:r:a1');
    expect(rainbow.run.army.pieces['white:r:a1'].auraId).toBe('rainbow');
    expect(parseDevTestCommand('modifier magnetic white:r:a1')).toEqual({ kind: 'modifier', modifier: 'magnetic', pieceId: 'white:r:a1' });
    expect(parseDevTestCommand('modifier glitched white:r:a1')).toEqual({ kind: 'modifier', modifier: 'glitched', pieceId: 'white:r:a1' });
    for (const input of ['apply "Chaturanga: Laminated Polish" white:r:a1', 'apply "Cards of Chess: Deja Vu" white:k:e1', 'apply "Cards of Chess: Deja Vu" missing:n:b1', 'apply "Cards of Chess: The Queen" white:n:b1']) {
      const rejected = applyDevTestCommand(base, input);
      expect(rejected.run).toBe(base);
      expect(rejected.output).toContain('Rejected:');
    }
  });

  it('accepts every implemented Edition, Aura and Head ID by setup square and rejects unknown IDs atomically', () => {
    const base = createAnteRun('dev-console-all-modifiers', 'prep');
    for (const id of ['tempered', 'glass', 'plastic', 'ancient', 'magnetic', 'metal', 'gold', 'glitched']) {
      const result = applyDevTestCommand(base, `modifier a1 edition ${id}`);
      expect(result.run.army.pieces['white:r:a1'].editionId).toBe(id);
      expect(result.run.cash).toBe(base.cash);
    }
    for (const id of ['natural', 'laminated', 'rainbow']) {
      expect(applyDevTestCommand(base, `modifier a1 aura ${id}`).run.army.pieces['white:r:a1'].auraId).toBe(id);
    }
    for (const id of ['purple', 'red', 'blue', 'gold']) {
      expect(applyDevTestCommand(base, `modifier a1 head ${id}`).run.army.pieces['white:r:a1'].headId).toBe(id);
    }
    for (const input of ['modifier a1 edition fake', 'modifier a1 aura fake', 'modifier a1 head fake']) {
      expect(applyDevTestCommand(base, input).run).toBe(base);
    }
  });

  it('rejects capacity overflow without changing the full-card scratch run', () => {
    const base = createAnteRun('dev-console-capacity', 'prep');
    const run = { ...base, masterCards: [
      { id: 'legacy:file:1', cardId: 'file-scholar' as const },
      { id: 'legacy:capture:2', cardId: 'capture-focus' as const },
      { id: 'legacy:file:3', cardId: 'file-scholar' as const },
      { id: 'legacy:capture:4', cardId: 'capture-focus' as const },
      { id: 'legacy:file:5', cardId: 'file-scholar' as const },
    ] };
    expect(run.masterCards).toHaveLength(5);
    const rejected = applyDevTestCommand(run, 'give mc rook-tempering');
    expect(rejected.run).toBe(run);
    expect(rejected.output).toContain('Master Card capacity is full');
  });

  it('uses the shared consumable capacity for isolated dev hand grants', () => {
    const base = createAnteRun('dev-consumable-capacity', 'prep');
    const full = { ...base, consumables: Array.from({ length: CONSUMABLE_HAND_CAPACITY }, () => 'Chaturanga: The Princess' as const), heldConsumableIds: Array.from({ length: CONSUMABLE_HAND_CAPACITY }, (_, index) => `held:${index}`) };
    const rejected = applyDevTestCommand(full, 'give consumable "Chaturanga: Time"');
    expect(rejected.run.consumables).toEqual(full.consumables);
    expect(rejected.run.heldConsumableIds).toEqual(full.heldConsumableIds);
    expect(rejected.output).toContain(`capacity is full (${CONSUMABLE_HAND_CAPACITY}/${CONSUMABLE_HAND_CAPACITY})`);
  });
});
