import { describe, expect, it } from 'vitest';
import { createAnteRun, beginEncounter, continueCashOut, skipBlind, recordEngineOutcome, type SkipTagId } from '../src/roguelike/anteRun';
import { initialBossState } from '../src/roguelike/bosses';
import { createGame } from '../src/game';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';

function seedFor(tagId: SkipTagId, encounterIndex = 0): string {
  for (let i = 0; i < 10_000; i++) {
    const run = createAnteRun(`skip-tag-${encounterIndex}-${i}`, 'prep');
    if (run.skipTagOffers.find((offer) => offer.encounterIndex === encounterIndex)?.tagId === tagId) return run.seed;
  }
  throw new Error(`No deterministic seed found for ${tagId}.`);
}

describe('owner-approved ordinary Skip Tags', () => {
  it('persists one deterministic, unfiltered tag for every ordinary encounter offer', () => {
    const first = createAnteRun('skip-tags-stable', 'prep');
    const reloaded = readSave(serializeSave(createSave(first, createGame(first.encounterStartFen))));
    expect(first.skipTagOffers).toHaveLength(16);
    expect(first.skipTagOffers.map((offer) => offer.encounterIndex)).not.toContain(2);
    expect(first.skipTagOffers).toEqual(createAnteRun('skip-tags-stable', 'prep').skipTagOffers);
    expect(reloaded).toMatchObject({ kind: 'valid', value: { run: { skipTagOffers: first.skipTagOffers } } });
    expect(first.randomCounters).toEqual({});
  });

  it('migrates a schema 28 save into fixed tag offers without advancing gameplay RNG', () => {
    const current = createSave(createAnteRun('skip-tag-v28', 'prep'), createGame());
    const old = { ...current, schema: 28, run: { ...current.run } } as unknown as Record<string, unknown>;
    delete (old.run as Record<string, unknown>).skipTagOffers;
    delete (old.run as Record<string, unknown>).skipTagReceipts;
    delete (old.run as Record<string, unknown>).pendingSkipBountyOfferIds;
    delete (old.run as Record<string, unknown>).skippedEncounters;
    const migrated = readSave(JSON.stringify(old));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 29, run: { skippedEncounters: 0, skipTagReceipts: [], pendingSkipBountyOfferIds: [] } } });
    if (migrated.kind === 'valid') expect(migrated.value.run.skipTagOffers).toEqual(createAnteRun('skip-tag-v28', 'prep').skipTagOffers);
  });

  it('skips an ordinary encounter once, advances directly, and preserves run assets', () => {
    const base = createAnteRun(seedFor('fast-track'), 'prep');
    const run = { ...base, cash: 11, levels: { Direct: 3 }, score: 17, masterCards: [{ id: 'mc-1', cardId: 'sharp-eye' as const }] };
    const skipped = skipBlind(run, 'skip:ordinary-0');
    expect(skipped).toMatchObject({ encounterIndex: 1, match: 'Your Enemy', phase: 'prep', cash: 16, score: 0, levels: { Direct: 3 }, skippedEncounters: 1 });
    expect(skipped.army).toEqual(run.army);
    expect(skipped.masterCards).toEqual(run.masterCards);
    expect(skipped.skipTagReceipts[0]).toMatchObject({ cashBefore: 11, cashDelta: 5, bountyEarned: false });
    expect(skipped.cashOutBreakdown).toBeNull();
    expect(skipBlind(skipped, 'skip:ordinary-0')).toBe(skipped);
    const persisted = readSave(serializeSave(createSave(skipped, createGame(skipped.encounterStartFen))));
    expect(persisted.kind).toBe('valid');
    if (persisted.kind === 'valid') expect(skipBlind(persisted.value.run, 'skip:ordinary-0')).toBe(persisted.value.run);
  });

  it('applies Treasury from the pre-skip bankroll and caps the addition at $40', () => {
    const low = { ...createAnteRun(seedFor('treasury'), 'prep'), cash: 18 };
    expect(skipBlind(low).cash).toBe(36);
    const high = { ...low, cash: 125 };
    expect(skipBlind(high).cash).toBe(165);
  });

  it('keeps Bounty pending through ordinary skips and pays $25 only on a genuine Boss clear', () => {
    const first = createAnteRun(seedFor('bounty'), 'prep');
    const skippedSmall = skipBlind(first);
    const skippedBig = skipBlind(skippedSmall);
    expect(skippedSmall).toMatchObject({ cash: 0, pendingSkipBountyOfferIds: [first.skipTagOffers[0].id], skippedEncounters: 1 });
    expect(skippedBig).toMatchObject({ encounterIndex: 2, match: 'Boss', cash: 5, pendingSkipBountyOfferIds: [first.skipTagOffers[0].id], skippedEncounters: 2 });
    const bossPrep = { ...skippedBig, boss: initialBossState('the-crusader'), score: skippedBig.goal };
    const boss = beginEncounter(bossPrep, 100);
    const cleared = recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'boss-clear', undefined, undefined, 200);
    expect(cleared).toMatchObject({ phase: 'cashout', cashOutBreakdown: { skipTagBountyBonus: 25, total: expect.any(Number) }, pendingSkipBountyOfferIds: [] });
    expect(cleared.cash).toBe(5);
    const saved = readSave(serializeSave(createSave(cleared, createGame(cleared.encounterStartFen))));
    expect(saved).toMatchObject({ kind: 'valid', value: { run: { cashOutBreakdown: { skipTagBountyBonus: 25 } } } });
    const collected = continueCashOut(cleared);
    expect(continueCashOut(collected).cash).toBe(collected.cash);
  });

  it('pays each distinct Bounty offer once when both ordinary encounter tags are Bounty', () => {
    let seed = '';
    for (let i = 0; i < 10_000; i++) {
      const candidate = `skip-double-bounty-${i}`;
      const offers = createAnteRun(candidate, 'prep').skipTagOffers;
      if (offers[0].tagId === 'bounty' && offers[1].tagId === 'bounty') { seed = candidate; break; }
    }
    expect(seed).not.toBe('');
    const start = createAnteRun(seed, 'prep');
    const one = skipBlind(start);
    const two = skipBlind(one);
    expect(two.pendingSkipBountyOfferIds).toEqual([start.skipTagOffers[0].id, start.skipTagOffers[1].id]);
    const boss = beginEncounter({ ...two, boss: initialBossState('the-crusader'), score: two.goal }, 100);
    const cleared = recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'double-bounty-clear', undefined, undefined, 200);
    expect(cleared.cashOutBreakdown?.skipTagBountyBonus).toBe(50);
    expect(cleared.pendingSkipBountyOfferIds).toEqual([]);
  });

  it('does not pay a pending Bounty on a drawn Boss and rejects Boss skips', () => {
    const run = createAnteRun(seedFor('bounty'), 'prep');
    const skipped = skipBlind(run);
    const atBoss = skipBlind(skipped);
    const bossPrep = { ...atBoss, boss: initialBossState('the-crusader') };
    expect(skipBlind(bossPrep)).toMatchObject({ encounterIndex: 2, match: 'Boss', cash: 5, message: expect.stringContaining('cannot be skipped') });
    const drawn = recordEngineOutcome({ ...beginEncounter(bossPrep, 100), turn: 'engine' }, 'draw', 'boss-draw', undefined, undefined, 200);
    expect(drawn).toMatchObject({ phase: 'cashout', cashOut: 0, cashOutBreakdown: { skipTagBountyBonus: 0 }, pendingSkipBountyOfferIds: [] });
    const lost = recordEngineOutcome({ ...beginEncounter(bossPrep, 100), turn: 'engine', score: 0 }, 'checkmate', 'boss-loss', undefined, undefined, 200);
    expect(lost).toMatchObject({ phase: 'lost', cash: 5, pendingSkipBountyOfferIds: expect.any(Array) });
  });
});
