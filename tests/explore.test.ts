import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine/game';
import { WHITE } from '../src/engine/position';
import { notation } from '../src/engine/notation';
import { Book } from '../src/learn/book';
import { ABOUT_NAMES, aboutOpening } from '../src/learn/about';
import { narrate, openingOf } from '../src/learn/narrator';
import openings from '../src/learn/openings.txt?raw';

const book = new Book(openings);

function play(text: string): Game {
  const game = new Game();
  for (const san of text.split(' ').filter(Boolean)) {
    game.play(game.legal.find((m) => {
      game.position.make(m);
      const same = notation(m, game.legal, game.position) === san;
      game.position.unmake(m);
      return same;
    })!);
  }
  return game;
}
const why = (text: string) => narrate(play(text), book, null).said!.at(-1)!.why;

describe('naming the opening', () => {
  it('follows the game from name to name', () => {
    expect(narrate(play('e4'), book, null).title).toBe("King's Pawn Game");
    expect(narrate(play('e4 c5'), book, null).title).toBe('Sicilian Defense');
    expect(narrate(play('e4 e5 Nf3 Nc6 Bc4'), book, null).title).toBe('Italian Game');
  });

  it('announces a name only when it is new', () => {
    expect(narrate(play('e4 e5 Nf3'), book, null).note).toContain("King's Knight Opening");
    expect(narrate(play('e4 e5 Nf3 Nc6'), book, null).note).toBe('');
  });

  it('says when the game leaves the known openings, once', () => {
    expect(narrate(play('e4 c5 Ke2 h5'), book, null).title).toBe('Sicilian Defense');
    const { knownTo } = openingOf(play('e4 c5 Ke2 h5 Ke1 h4').moves, book);
    const line = 'e4 c5 Ke2 h5 Ke1 h4'.split(' ');
    expect(narrate(play(line.slice(0, knownTo + 1).join(' ')), book, null).note).toContain('out of book');
    expect(narrate(play(line.slice(0, knownTo + 2).join(' ')), book, null).note).not.toContain('out of book');
  });

  it("tells the person's move and the reply against the computer", () => {
    const { said } = narrate(play('e4 e5'), book, WHITE);
    expect(said!.map(({ move }) => move)).toEqual(['Pawn to e4', 'Pawn to e5']);
  });
});

describe('telling what a move does', () => {
  it.each([
    ['e4', 'space in the center'],
    ['e4 e5 Nf3', 'into play'],
    ['e4 d5 exd5', 'Black can take back'],
    ['f3 e5 g4 Qh4#', 'Checkmate'],
    ['e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 'tucks the king away'],
    ['e4 e5 Ke2', 'no longer castle'],
    ['e4 e5 Qh5', 'queen comes out early'],
    ['e4 e6 d4 d5 Nc3 Bb4', 'A pin'],
  ])('%s', (moves, text) => expect(why(moves)).toContain(text));
});

describe('the explanations', () => {
  const about = (moves: string) => aboutOpening(openingOf(play(moves).moves, book).names)?.name;

  it('all belong to a real opening', () => {
    const names = openings.split('\n').map((line) => line.split('\t')[0]);
    // The list names the King's Gambit, Danish Gambit and some others only by how they were answered.
    for (const entry of ABOUT_NAMES) expect(names.some((n) => n.startsWith(entry)), entry).toBe(true);
  });

  it.each([
    ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'],
    ['e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 'Italian Game: Two Knights Defense'],
    ['d4 d5 c4', "Queen's Gambit"],
    ['d4 d5 c4 e6', "Queen's Gambit Declined"],
    ['e4 e5 f4 exf4', "King's Gambit"],
    // Stays with the last one once the game is out of book.
    ['e4 c5 Ke2 h5 Ke1 h4', 'Sicilian Defense'],
    ['a3', 'A rare opening'],
  ])('%s', (moves, name) => expect(about(moves)).toBe(name));

  it('says nothing before the first move', () => expect(about('')).toBeUndefined());
});
