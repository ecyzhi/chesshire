import { Position } from '../engine/position';
import type { Move } from '../engine/position';
import { LEVELS, Search } from './search';
import type { Level } from './search';

export type PlainMove = Pick<Move, 'from' | 'to' | 'promotion'>;
export interface Question {
  id: number;
  level: Level;
  /** Every move of the game so far, from the starting position. */
  moves: PlainMove[];
}
export interface Answer {
  id: number;
  move: PlainMove;
}

export const sameMove = (a: PlainMove, b: PlainMove) =>
  a.from === b.from && a.to === b.to && a.promotion === b.promotion;

/** Chooses a move for the side to play. */
export function answer({ id, level, moves }: Question): Answer {
  const position = new Position();
  const seen: number[] = [];
  for (const played of moves) {
    seen.push(position.hashLow, position.hashHigh);
    position.make(position.legalMoves().find((m) => sameMove(m, played))!);
  }
  const { from, to, promotion } = new Search(position, seen).bestMove(LEVELS[level])!;
  return { id, move: { from, to, promotion } };
}
