import { describe, expect, it } from 'vitest';
import { Position, START_FEN, squareName } from '../src/engine/position';
import { LEVELS, Search } from '../src/ai/search';
import { evaluate } from '../src/ai/evaluate';

const best = (fen: string, depth: number) => {
  const move = new Search(new Position(fen)).bestMove({ depth, milliseconds: 20_000, noise: 0 })!;
  return squareName(move.from) + squareName(move.to);
};

describe('position hash', () => {
  it('matches a fresh position after every move and is restored after undo', () => {
    let seed = 11;
    const position = new Position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
    const line = [];
    for (let i = 0; i < 80; i++) {
      const moves = position.legalMoves();
      if (!moves.length) break;
      const move = moves[(seed = (seed * 48271) % 2147483647) % moves.length];
      line.push({ move, low: position.hashLow, high: position.hashHigh });
      position.make(move);
      const fresh = new Position(position.fen());
      expect([position.hashLow, position.hashHigh]).toEqual([fresh.hashLow, fresh.hashHigh]);
    }
    for (const { move, low, high } of line.reverse()) {
      position.unmake(move);
      expect([position.hashLow, position.hashHigh]).toEqual([low, high]);
    }
  });
});

describe('evaluation', () => {
  it('is level at the start and the same for both colors', () => {
    expect(evaluate(new Position())).toBe(0);
    const white = new Position('4k3/2p5/8/3P4/8/5N2/PP6/4K3 w - - 0 1');
    const black = new Position('4k3/pp6/5n2/8/3p4/8/2P5/4K3 b - - 0 1');
    expect(evaluate(white)).toBe(evaluate(black));
  });
});

describe('search', () => {
  it.each([
    ['mate in one', '6k1/5ppp/8/8/8/8/8/K2R4 w - - 0 1', 2, 'd1d8'],
    ['mate in two', 'kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1', 4, 'a1a6'],
    ['a free queen', '4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1', 3, 'c3d5'],
    ['a knight fork', 'q3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 3, 'd5c7'],
    ['stalemate avoided when winning', '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', 4, 'g5g7'],
  ])('finds %s', (_name, fen, depth, move) => {
    expect(best(fen, depth)).toBe(move);
  });

  it('takes a draw by repetition when losing', () => {
    // White is a queen down. Ka1-b1 returns to a position already on the board.
    const position = new Position('7k/8/8/8/8/2q5/8/K7 w - - 10 40');
    const target = new Position('7k/8/8/8/8/2q5/8/1K6 b - - 11 40');
    const other = new Position('7k/8/8/8/8/8/8/K7 b - - 0 1');
    const earlier = [other, target, other, target].flatMap((p) => [p.hashLow, p.hashHigh]);
    const move = new Search(position, earlier)
      .bestMove({ depth: 4, milliseconds: 20_000, noise: 0 })!;
    expect(squareName(move.to)).toBe('b1');
  });

  it('stops on time and leaves a legal move', () => {
    const position = new Position(START_FEN);
    const legal = position.legalMoves().map((m) => `${m.from}-${m.to}`);
    const begin = performance.now();
    const move = new Search(position).bestMove({ ...LEVELS.hard, milliseconds: 150 })!;
    expect(performance.now() - begin).toBeLessThan(600);
    expect(legal).toContain(`${move.from}-${move.to}`);
  });

  it('answers at every level', () => {
    for (const limits of Object.values(LEVELS)) {
      expect(new Search(new Position()).bestMove({ ...limits, milliseconds: 100 })).not.toBeNull();
    }
  });
});
