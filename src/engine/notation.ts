import { KING, PAWN, fileOf, rankOf, squareName, typeOf } from './position';
import type { Move, PieceType, Position } from './position';

const LETTERS: Record<PieceType, string> = { 1: '', 2: 'N', 3: 'B', 4: 'R', 5: 'Q', 6: 'K' };

/**
 * Standard algebraic notation, such as "Nbxd2+".
 * @param legal Every legal move in the position before the move.
 * @param after The position once the move has been made.
 */
export function notation(move: Move, legal: Move[], after: Position): string {
  const check = !after.inCheck() ? '' : after.legalMoves().length ? '+' : '#';
  if (move.rook) return (fileOf(move.to) === 6 ? 'O-O' : 'O-O-O') + check;

  const type = typeOf(move.piece);
  const from = squareName(move.from);
  let origin = '';
  if (type === PAWN) {
    if (move.captured) origin = from[0];
  } else if (type !== KING) {
    // Name the file, else the rank, else both, when another such piece could go there.
    const rivals = legal.filter(
      (m) => m.piece === move.piece && m.to === move.to && m.from !== move.from,
    );
    if (rivals.length) {
      if (rivals.every((m) => fileOf(m.from) !== fileOf(move.from))) origin = from[0];
      else if (rivals.every((m) => rankOf(m.from) !== rankOf(move.from))) origin = from[1];
      else origin = from;
    }
  }
  const promotion = move.promotion ? `=${LETTERS[move.promotion]}` : '';
  return LETTERS[type] + origin + (move.captured ? 'x' : '') + squareName(move.to) + promotion + check;
}
