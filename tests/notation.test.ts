import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine/game';
import { squareName } from '../src/engine/position';

describe('notation and undo', () => {
  it('writes moves like chess.js, and undo restores every earlier state', () => {
    let seed = 5;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let g = 0; g < 25; g++) {
      const game = new Game();
      const theirs = new Chess();
      const states: string[] = [];
      while (!game.result && states.length < 160) {
        states.push(game.position.fen());
        const move = game.legal[random(game.legal.length)];
        game.play(move);
        const { san } = theirs.move({
          from: squareName(move.from), to: squareName(move.to),
          promotion: move.promotion ? '..nbrq'[move.promotion] : undefined,
        });
        expect(game.notation.at(-1)).toBe(san);
      }
      while (states.length) {
        game.undo();
        expect(game.position.fen()).toBe(states.pop());
        expect(game.result).toBeNull();
      }
      expect(game.undo()).toBeNull();
      expect(game.notation).toEqual([]);
    }
  });

  it('does not count a position that was taken back towards repetition', () => {
    const game = new Game();
    const play = (from: string, to: string) =>
      game.play(game.legal.find((m) => squareName(m.from) === from && squareName(m.to) === to)!);
    const shuffle = () => {
      play('g1', 'f3'); play('g8', 'f6'); play('f3', 'g1'); play('f6', 'g8');
    };
    shuffle();
    game.undo();
    play('f6', 'g8');
    expect(game.result).toBeNull();
    shuffle();
    expect(game.result).toEqual({ kind: 'draw', reason: 'repetition' });
    game.undo();
    expect(game.result).toBeNull();
  });
});
