import type { Game } from '../engine/game';
import { Position } from '../engine/position';
import type { Color, Move } from '../engine/position';
import { splitName } from './book';
import type { Book } from './book';
import type { Speech } from './coach';
import { findTactic, tacticArrows } from './tactics';
import { sayMove, tellMove } from './words';

export interface Opening {
  /** The last named opening the game went through, in full. */
  name?: string;
  /** Every named opening on the way, first to last. */
  names: string[];
  /** How many moves had been played when it got that name, leaving out names that only add detail. */
  namedAt: number;
  /** How many moves the game stayed among the known openings. */
  knownTo: number;
}

/** Follows a game through the named openings. */
export function openingOf(moves: Move[], book: Book): Opening {
  const position = new Position();
  const opening: Opening = { names: [], namedAt: 0, knownTo: 0 };
  moves.forEach((move, i) => {
    position.make(move);
    const name = book.name(position);
    if (name) {
      const { family, branch } = splitName(name);
      const before = splitName(opening.name ?? '');
      if (family !== before.family || (branch && branch !== before.branch)) opening.namedAt = i + 1;
      opening.name = name;
      opening.names.push(name);
    }
    // A game can come back to a known position by another order of moves.
    if (book.weight(position)) opening.knownTo = i + 1;
  });
  return opening;
}

export interface Narration extends Speech {
  /** The branch of the opening in the title. */
  branch?: string;
  /** Set when the latest moves left the named openings. */
  outOfBook?: string;
}

/** What there is to say about the latest moves of any game from the usual start. */
export function narrate(game: Game, book: Book | null, you: Color | null): Narration {
  const { moves } = game;
  const speech: Narration = { title: 'Your first move', note: '', said: [], arrows: [], suggest: false, mayAsk: false };
  if (!moves.length) {
    speech.note = you === null
      ? 'Move any piece for White, then one for Black, and so on. I name the opening and tell you what each move does.'
      : 'I name the opening and tell you what each move does, yours and mine.';
    return speech;
  }

  // Against the computer its reply comes at once, so the person's own move stays up beside it.
  const from = moves.length - (you === game.turn ? 2 : 1);
  const position = new Position();
  moves.forEach((move, i) => {
    position.make(move);
    if (i >= from) speech.said!.push({ move: sayMove(move), why: tellMove(position, move, i + 1) });
  });
  const tactic = findTactic(position, moves.at(-1)!);
  if (tactic) speech.arrows = tacticArrows(tactic);

  speech.title = 'Your game';
  if (!book) return speech;
  const { name, namedAt, knownTo } = openingOf(moves, book);
  if (name) {
    const { family, branch } = splitName(name);
    speech.title = family;
    speech.branch = branch;
    if (namedAt > from) speech.note = `Opening name: ${family}${branch ? `, ${branch}` : ''}.`;
  }
  if (knownTo < moves.length && knownTo >= from) {
    speech.outOfBook = 'That leaves the named openings, which players call "out of book".';
    speech.note = speech.outOfBook;
  }
  return speech;
}
