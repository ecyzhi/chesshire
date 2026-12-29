import { describe, expect, it } from 'vitest';
import { sameMove } from '../src/ai/answer';
import { pawnEndingMove } from '../src/ai/pawn-ending';
import { Game } from '../src/engine/game';
import { BLACK, Position, WHITE, squareName } from '../src/engine/position';
import { Book } from '../src/learn/book';
import { Coach } from '../src/learn/coach';
import { ENDGAMES, LESSONS, OPENINGS } from '../src/learn/lessons';
import type { Phase } from '../src/learn/lessons';
import openings from '../src/learn/openings.txt?raw';
import { findTactic } from '../src/learn/tactics';
import { whyMove } from '../src/learn/words';

const book = new Book(openings);

function play(game: Game, ...moves: string[]): Game {
  for (const text of moves) {
    game.play(game.legal.find((m) => squareName(m.from) + squareName(m.to) === text)!);
  }
  return game;
}
/** Plays one move from a position, and returns the pattern it made. */
function tactic(fen: string, text: string) {
  const game = play(new Game(fen), text);
  return findTactic(game.position, game.moves[0]);
}
const names = (squares: number[]) => squares.map(squareName).sort();

describe('lessons', () => {
  it.each([...OPENINGS, ...ENDGAMES].map((l) => [l.name, l] as const))('%s can be played', (_, lesson) => {
    const phase: Phase = ENDGAMES.includes(lesson) ? 'endgame' : 'opening';
    const coach = new Coach({ phase, lesson: lesson.id, free: false });
    const game = coach.newGame();
    while (game.moves.length < coach.line.length) {
      if (game.turn === lesson.side) {
        const speech = coach.speak(game, book);
        expect(speech.title).toBe(lesson.name);
        expect(speech.advice).toBeDefined();
        expect(speech.arrows).toHaveLength(1);
      } else {
        expect(coach.catMove(game, book).play).toBeDefined();
      }
      game.play(game.legal.find((m) => sameMove(m, coach.line[game.moves.length]))!);
    }
  });

  it('keeps every opening among the named ones', () => {
    for (const lesson of OPENINGS) {
      const game = new Coach({ phase: 'opening', lesson: lesson.id, free: false }).newGame();
      const { line } = new Coach({ phase: 'opening', lesson: lesson.id, free: false });
      let last = '';
      for (const move of line) {
        game.play(game.legal.find((m) => sameMove(m, move))!);
        last = book.name(game.position) ?? last;
      }
      expect(last).toContain(lesson.name);
    }
  });

  it('ends the mating lessons in checkmate', () => {
    for (const id of ['ladder', 'queen-mate']) {
      const coach = new Coach({ phase: 'endgame', lesson: id, free: false });
      const game = coach.newGame();
      for (const move of coach.line) game.play(game.legal.find((m) => sameMove(m, move))!);
      expect(game.result).toEqual({ kind: 'checkmate', winner: WHITE });
    }
  });
});

describe('leaving an opening', () => {
  const italian = () => new Coach({ phase: 'opening', lesson: 'italian', free: false });

  it('names the opening the Cat went into, and offers a move', () => {
    const speech = italian().speak(play(new Game(), 'e2e4', 'c7c5'), book);
    expect(speech.title).toBe('Sicilian Defense');
    expect(speech.note).toContain('That is the Sicilian Defense.');
    expect(speech.suggest).toBe(true);
  });

  it('says so when the Cat plays something unknown', () => {
    const speech = italian().speak(play(new Game(), 'e2e4', 'e7e5', 'g1f3', 'h7h5'), book);
    expect(speech.note).toContain('out of book');
  });

  it('names what the person played instead', () => {
    const speech = italian().speak(play(new Game(), 'd2d4', 'd7d5'), book);
    expect(speech.note).toContain('The lesson move was pawn to e4');
    expect(speech.note).toContain("Queen's Pawn Game");
  });

  it('strays once when asked to surprise, and never before the opening has begun', () => {
    for (const lesson of OPENINGS) {
      for (let i = 0; i < 20; i++) {
        const coach = Coach.start('opening', lesson.id, true);
        const game = coach.newGame();
        const at = coach.learning.strayAt!;
        expect(at).toBeGreaterThan(0);
        for (const move of coach.line.slice(0, at)) game.play(game.legal.find((m) => sameMove(m, move))!);
        expect(game.turn).not.toBe(coach.you);
        const { play: one, among } = coach.catMove(game, book);
        for (const move of one ? [one] : among!) expect(sameMove(move, coach.line[at])).toBe(false);
      }
    }
  });

  it('knows an opening reached in another order', () => {
    const game = play(new Game(), 'c2c4', 'e7e6', 'd2d4', 'd7d5');
    expect(book.name(game.position)).toContain("Queen's Gambit Declined");
  });
});

describe('middlegame lessons', () => {
  it('start after the opening and cannot be undone past it', () => {
    for (const lesson of LESSONS.middlegame) {
      const coach = Coach.start('middlegame', lesson.id, false);
      expect(coach.newGame().moves).toHaveLength(coach.floor);
    }
  });
});

describe('tactics in a game', () => {
  it('tells the person about a pattern they made, though the Cat has moved since', () => {
    const coach = new Coach({ phase: 'opening', lesson: 'italian', free: false });
    const game = play(new Game(), 'e2e4', 'e7e5', 'b1c3', 'd8g5', 'c3d5', 'g5g6', 'd5c7', 'e8d8');
    expect(coach.speak(game, book).note)
      .toBe('Your last move made a fork, so I had to respond. Check what you can still take.');
  });
});

describe('tactics', () => {
  it('finds a fork', () => {
    const found = tactic('q3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7');
    expect(found).toMatchObject({ kind: 'fork' });
    expect(found?.kind === 'fork' && names(found.targets)).toEqual(['a8', 'e8']);
  });
  it('does not call it a fork when the piece can simply be taken', () => {
    expect(tactic('q2k4/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7')).toBeNull();
  });
  it('finds a pin to the king and to the queen', () => {
    expect(tactic('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5')).toMatchObject({ kind: 'pin' });
    expect(tactic('3qk3/4p3/5n2/8/8/8/8/2B1K3 w - - 0 1', 'c1g5')).toBeNull(); // the pawn is in the way
    expect(tactic('3qk3/8/5n2/8/8/8/8/2B1K3 w - - 0 1', 'c1g5')).toMatchObject({ kind: 'pin' });
  });
  it('finds a skewer', () => {
    expect(tactic('4q3/8/8/4k3/8/8/8/R5K1 w - - 0 1', 'a1e1')).toMatchObject({ kind: 'skewer' });
  });
  it('finds a discovered attack', () => {
    const found = tactic('3qk3/8/8/8/8/3B4/8/3RK3 w - - 0 1', 'd3a6');
    expect(found).toMatchObject({ kind: 'discovered' });
    // The queen can take the rook when nothing protects it.
    expect(tactic('3qk3/8/8/8/8/3B4/8/3R2K1 w - - 0 1', 'd3a6')).toBeNull();
  });
  it('finds a back-rank mate, and not every mate on the last row', () => {
    expect(tactic('6k1/5ppp/8/8/8/8/8/K2R4 w - - 0 1', 'd1d8')).toEqual({ kind: 'back-rank' });
    expect(tactic('6k1/R7/8/8/8/8/8/K2R4 w - - 0 1', 'd1d8')).toBeNull();
  });
  it('is quiet about ordinary opening moves', () => {
    const game = new Game();
    for (const text of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5']) {
      play(game, text);
      expect(findTactic(game.position, game.moves.at(-1)!)).toBeNull();
    }
  });
});

describe('reasons for a hint', () => {
  const why = (fen: string, text: string) => {
    const position = new Position(fen);
    const before = position.fen();
    const move = position.legalMoves().find((m) => squareName(m.from) + squareName(m.to) === text)!;
    const reason = whyMove(position, move, 30);
    expect(position.fen()).toBe(before);
    return reason;
  };
  it('explains what the move does', () => {
    expect(why('6k1/5ppp/8/8/8/8/8/K2R4 w - - 0 1', 'd1d8')).toContain('checkmate');
    expect(why('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1', 'c3d5')).toContain('wins a queen');
    expect(why('q3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7')).toContain('It makes a fork');
  });
  it('has something to say about every move of random games', () => {
    let seed = 3;
    for (let g = 0; g < 10; g++) {
      const game = new Game();
      while (!game.result && game.moves.length < 120) {
        const move = game.legal[(seed = (seed * 48271) % 2147483647) % game.legal.length];
        const before = game.position.fen();
        expect(whyMove(game.position, move, game.moves.length)).not.toMatch(/undefined|\.\./);
        expect(game.position.fen()).toBe(before);
        game.play(move);
      }
    }
  });
});

describe('king and pawn against king', () => {
  const finish = (fen: string) => {
    const game = new Game(fen);
    for (let move; (move = pawnEndingMove(game.position)) && game.moves.length < 80;) {
      game.play(game.legal.find((m) => sameMove(m, move!))!);
      if (move.promotion) return 'queen';
      if (move.captured || game.result) break;
    }
    return 'draw';
  };
  it('wins what is won and holds what is drawn', () => {
    expect(finish('8/8/4k3/8/4K3/8/4P3/8 w - - 0 1')).toBe('queen');
    expect(finish('8/8/8/4k3/8/4K3/4P3/8 w - - 0 1')).toBe('draw');
    // The side that must move loses the opposition.
    expect(finish('4k3/8/4K3/4P3/8/8/8/8 w - - 0 1')).toBe('queen');
    expect(finish('4k3/4P3/4K3/8/8/8/8/8 b - - 0 1')).toBe('draw');
    // A pawn on the edge does not win against a king in the corner.
    expect(finish('k7/8/K7/P7/8/8/8/8 w - - 0 1')).toBe('draw');
    // The same for a black pawn.
    expect(finish('8/4p3/8/4k3/8/4K3/8/8 b - - 0 1')).toBe('queen');
  });
  it('leaves other endings alone', () => {
    expect(pawnEndingMove(new Position('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1'))).toBeNull();
    expect(new Position('8/4p3/8/4k3/8/4K3/8/8 b - - 0 1').turn).toBe(BLACK);
  });
});
