import { Position } from '../engine/position';
import type { Move } from '../engine/position';
import { pawnEndingMove } from './pawn-ending';
import { LEVELS, Search } from './search';
import type { Level } from './search';

export type PlainMove = Pick<Move, 'from' | 'to' | 'promotion'>;
export interface Question {
  id: number;
  level: Level;
  /** The position the game started from, if not the usual one. */
  fen?: string;
  /** Every move of the game so far. */
  moves: PlainMove[];
  /** The only moves to choose from, if not every legal one. */
  among?: PlainMove[];
}
export interface Answer {
  id: number;
  move: PlainMove;
}

export const plainMove = ({ from, to, promotion }: PlainMove): PlainMove => ({ from, to, promotion });
export const sameMove = (a: PlainMove, b: PlainMove) =>
  a.from === b.from && a.to === b.to && a.promotion === b.promotion;

/** Chooses a move for the side to play. */
export function answer({ id, level, fen, moves, among }: Question): Answer {
  const position = new Position(fen);
  const seen: number[] = [];
  for (const played of moves) {
    seen.push(position.hashLow, position.hashHigh);
    position.make(position.legalMoves().find((m) => sameMove(m, played))!);
  }
  const legal = position.legalMoves();
  const allowed = among ? legal.filter((m) => among.some((a) => sameMove(a, m))) : legal;
  const { from, to, promotion } = (!among && level === 'hard' && pawnEndingMove(position))
    || new Search(position, seen).bestMove(LEVELS[level], allowed.length ? allowed : legal)!;
  return { id, move: { from, to, promotion } };
}
