import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { Position, START_FEN, squareName } from '../src/engine/position';
import type { Move } from '../src/engine/position';

function perft(position: Position, depth: number): number {
  const moves = position.legalMoves();
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (const move of moves) {
    position.make(move);
    nodes += perft(position, depth - 1);
    position.unmake(move);
  }
  return nodes;
}

const uci = (m: Move) => squareName(m.from) + squareName(m.to) + (m.promotion ? '..nbrq'[m.promotion] : '');

describe('move generation', () => {
  // Published node counts: https://www.chessprogramming.org/Perft_Results
  it.each([
    ['start', START_FEN, 4, 197281],
    ['castling and pins', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['en passant pins', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
    ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['promotion with capture', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
    ['middlegame', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', 3, 89890],
  ])('counts every position: %s', (_name, fen, depth, nodes) => {
    const position = new Position(fen);
    expect(perft(position, depth)).toBe(nodes);
    expect(position.fen()).toBe(fen);
  }, 60_000);

  it('agrees with chess.js through random games', () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let g = 0; g < 25; g++) {
      const ours = new Position();
      const theirs = new Chess();
      for (let ply = 0; ply < 150; ply++) {
        const moves = ours.legalMoves();
        const expected = theirs.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));
        expect(moves.map(uci).sort()).toEqual(expected.sort());
        expect(ours.inCheck()).toBe(theirs.isCheck());
        expect(ours.insufficientMaterial()).toBe(theirs.isInsufficientMaterial());
        if (!moves.length) break;
        const move = moves[random(moves.length)];
        ours.make(move);
        theirs.move({
          from: squareName(move.from), to: squareName(move.to),
          promotion: move.promotion ? '..nbrq'[move.promotion] : undefined,
        });
        expect(ours.fen().split(' ')[0]).toBe(theirs.fen().split(' ')[0]);
      }
    }
  }, 60_000);
});
