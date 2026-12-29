import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine/game';
import { BLACK, KNIGHT, PAWN, QUEEN, WHITE, parseSquare } from '../src/engine/position';

function play(game: Game, line: string): Game {
  for (const step of line.split(' ')) {
    const move = game.legal.find(
      (m) => m.from === parseSquare(step.slice(0, 2)) && m.to === parseSquare(step.slice(2, 4))
        && (!m.promotion || '..nbrq'[m.promotion] === step[4]),
    );
    if (!move) throw new Error(`${step} is not legal`);
    game.play(move);
  }
  return game;
}

describe('game results', () => {
  it('ends in checkmate', () => {
    const game = play(new Game(), 'f2f3 e7e5 g2g4 d8h4');
    expect(game.result).toEqual({ kind: 'checkmate', winner: BLACK });
    expect(game.movesFrom(parseSquare('a2'))).toEqual([]);
  });

  it('ends in stalemate', () => {
    const game = play(new Game('7k/8/8/6Q1/8/8/8/K7 w - - 0 1'), 'g5g6');
    expect(game.result).toEqual({ kind: 'draw', reason: 'stalemate' });
  });

  it('is drawn when a position occurs three times', () => {
    const game = play(new Game(), 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1');
    expect(game.result).toBeNull();
    play(game, 'f6g8');
    expect(game.result).toEqual({ kind: 'draw', reason: 'repetition' });
  });

  it('counts en passant as a different position only when the capture is possible', () => {
    // No black pawn can take on e3, so the position after e2e4 counts at once.
    const plain = play(new Game(), 'e2e4 g8f6 g1f3 f6g8 f3g1 g8f6 g1f3 f6g8 f3g1');
    expect(plain.result).toEqual({ kind: 'draw', reason: 'repetition' });
    // Here d4 could take on e3 the first time, so that position does not count.
    const possible = play(
      new Game('rnbqkbnr/ppp1pppp/8/8/3p4/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
      'e2e4 g8f6 g1f3 f6g8 f3g1 g8f6 g1f3 f6g8 f3g1',
    );
    expect(possible.result).toBeNull();
  });

  it('is drawn after fifty moves each without a capture or pawn move', () => {
    const game = play(new Game('7k/8/8/8/8/8/8/KR6 w - - 99 80'), 'b1b2');
    expect(game.result).toEqual({ kind: 'draw', reason: 'fifty-moves' });
  });

  it('puts checkmate ahead of the fifty-move rule', () => {
    const game = play(new Game('7k/8/6K1/8/8/8/8/R7 w - - 99 80'), 'a1a8');
    expect(game.result).toEqual({ kind: 'checkmate', winner: WHITE });
  });

  it('is drawn when nobody can give checkmate', () => {
    const game = play(new Game('7k/8/8/8/8/8/1p6/K1N5 w - - 0 1'), 'a1b2');
    expect(game.result).toEqual({ kind: 'draw', reason: 'material' });
    expect(new Game('7k/8/8/8/8/8/8/KNN5 w - - 0 1').result).toBeNull();
  });
});

describe('special moves', () => {
  it('castles with the rook', () => {
    const game = play(new Game('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), 'e1g1 e8c8');
    expect(game.position.fen()).toBe('2kr3r/8/8/8/8/8/8/R4RK1 w - - 2 2');
  });

  it('does not castle through an attacked square', () => {
    const game = new Game('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1');
    const to = game.movesFrom(parseSquare('e1')).map((m) => m.to);
    expect(to).not.toContain(parseSquare('g1'));
    expect(to).toContain(parseSquare('c1'));
  });

  it('captures en passant', () => {
    const game = play(new Game(), 'e2e4 a7a6 e4e5 d7d5 e5d6');
    expect(game.position.board[parseSquare('d5')]).toBe(0);
    expect(game.captured(BLACK)).toEqual([PAWN | BLACK]);
  });

  it('promotes to the chosen piece', () => {
    const game = new Game('8/P6k/8/8/8/8/8/K7 w - - 0 1');
    expect(game.movesFrom(parseSquare('a7'))).toHaveLength(4);
    expect(play(new Game('8/P6k/8/8/8/8/8/K7 w - - 0 1'), 'a7a8q').position.board[parseSquare('a8')])
      .toBe(QUEEN | WHITE);
    play(game, 'a7a8n');
    expect(game.position.board[parseSquare('a8')]).toBe(KNIGHT | WHITE);
  });
});
