import { describe, expect, it } from 'vitest';
import { Chess, type Square } from 'chess.js';
import { classifyCheckMove } from '../src/roguelike/classifyCheck';

const classify = (fen: string, from: Square, to: Square, promotion?: 'q'|'r'|'b'|'n') =>
  classifyCheckMove(fen, { from, to, promotion });

describe('pure legal check move classifier', () => {
  it('finds a direct check and a capture check from actual move facts', () => {
    const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const direct = classify(directFen, 'a1', 'e1');
    expect(direct).toMatchObject({status:'check',tags:['direct'],checkers:['e1']});
    expect(new Chess(directFen).fen()).toBe(directFen);

    const captureFen = '4k3/8/8/8/8/8/4r3/4R2K w - - 0 1';
    const capture = classify(captureFen, 'e1', 'e2');
    expect(capture).toMatchObject({status:'check',tags:['direct','capture'],checkers:['e2']});
  });

  it('distinguishes discovered check and returns overlapping double/direct/discovered tags', () => {
    const discoveredFen = '4k3/8/8/8/8/8/4N3/4R2K w - - 0 1';
    expect(classify(discoveredFen, 'e2', 'd4')).toMatchObject({status:'check',tags:['discovered'],checkers:['e1']});

    const doubleFen = '4k3/8/8/8/8/8/4B3/4R2K w - - 0 1';
    const double = classify(doubleFen, 'e2', 'h5');
    expect(double?.status).toBe('check');
    if (double?.status === 'check') {
      expect(double.checkers).toHaveLength(2);
      expect(double.tags).toEqual(['direct','discovered','double']);
    }
  });

  it('uses chess.js move facts for castling, promotion, and en passant checks', () => {
    const castleFen = '5k2/8/8/8/8/8/8/4K2R w K - 0 1';
    expect(classify(castleFen, 'e1', 'g1')).toMatchObject({status:'check',tags:['direct','castling']});

    const promotionFen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
    expect(classify(promotionFen, 'a7', 'a8', 'q')).toMatchObject({status:'check',tags:['direct','promotion']});

    const enPassantFen = '8/8/8/k3Pp1R/8/8/8/K7 w - f6 0 1';
    expect(classify(enPassantFen, 'e5', 'f6')).toMatchObject({status:'check',tags:['capture','discovered','en-passant'],checkers:['h5']});
  });

  it('returns no-check, illegal, or invalid-position without mutating any caller state', () => {
    const ordinaryFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const noCheck = classify(ordinaryFen, 'e2', 'e4');
    expect(noCheck).toMatchObject({status:'no-check',tags:[]});
    expect(new Chess(ordinaryFen).fen()).toBe(ordinaryFen);
    expect(classify(ordinaryFen, 'e2', 'e5')).toMatchObject({status:'illegal',tags:[]});
    expect(classify('not a fen', 'e2', 'e4')).toMatchObject({status:'invalid-position',tags:[]});
  });
});
