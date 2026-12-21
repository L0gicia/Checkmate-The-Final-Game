import { describe, it, expect } from 'vitest';
import { createGame } from '../src/game';
import { Chess } from 'chess.js';

describe('local chess domain adapter', () => {
  it('enforces legal moves, turn order, and check', () => {
    const game = createGame();
    expect(game.move('e2','e5')).toBeNull();
    expect(game.move('e2','e4')).not.toBeNull();
    expect(game.move('e7','e5')).not.toBeNull();
    expect(game.move('g1','f3')).not.toBeNull();
    expect(game.move('b8','c6')).not.toBeNull();
    expect(game.move('f1','b5')).not.toBeNull();
    expect(game.inCheck()).toBe(false);
    expect(game.turn()).toBe('b');
  });
  it('detects checkmate and stalemate', () => {
    const mate = createGame();
    for (const [from,to] of [['f2','f3'],['e7','e5'],['g2','g4'],['d8','h4']]) expect(mate.move(from,to)).not.toBeNull();
    expect(mate.inCheck()).toBe(true); expect(mate.outcome()).toBe('checkmate');
    const stale = new Chess('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1');
    expect(stale.isStalemate()).toBe(true);
  });
  it('offers all four promotion choices', () => {
    const position = new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    expect(position.moves({square:'a7',verbose:true}).filter(m=>m.to==='a8' && m.promotion).map(m=>m.promotion).sort()).toEqual(['b','n','q','r']);
    for (const choice of ['q','r','b','n']) expect(new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1').move({from:'a7',to:'a8',promotion:choice})?.promotion).toBe(choice);
  });
  it('supports castling, en passant, and promotion', () => {
    const castle = new Chess();
    for (const san of ['e4','e5','Nf3','Nc6','Bc4','Nf6','O-O']) expect(castle.move(san)).not.toBeNull();
    expect(castle.board()[7][6]?.type).toBe('k'); expect(castle.board()[7][5]?.type).toBe('r');
    const ep = new Chess();
    for (const san of ['e4','a6','e5','d5']) ep.move(san);
    expect(ep.move('exd6')).toMatchObject({flags:expect.stringContaining('e')});
    const promotion = new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    expect(promotion.move({from:'a7',to:'a8',promotion:'n'})?.promotion).toBe('n');
  });
});
