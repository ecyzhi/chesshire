import {
  BISHOP, BLACK, KING, KNIGHT, PAWN, QUEEN, ROOK, WHITE, colorOf, fileOf, onBoard, rankOf, typeOf,
} from '../engine/position';
import type { Position } from '../engine/position';

/** Piece values in hundredths of a pawn, indexed by piece type. */
export const VALUES = [0, 100, 320, 330, 500, 900, 0];

/**
 * Bonuses for where a piece stands, seen from White's side with rank 8 first.
 * Tomasz Michniewski's "Simplified Evaluation Function":
 * https://www.chessprogramming.org/Simplified_Evaluation_Function
 */
const PLACES: Record<number, number[]> = {
  [PAWN]: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  [KNIGHT]: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  [BISHOP]: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  [ROOK]: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  [QUEEN]: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  [KING]: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};
const KING_IN_ENDGAME = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
];

/** Bonus for a pawn with no enemy pawn ahead, by ranks advanced. */
const PASSED = [0, 5, 10, 20, 40, 70, 110, 0];
/** How much each piece type counts towards a middlegame; 24 at the start. */
const PHASE = [0, 0, 1, 1, 2, 4, 0];

const placeIndex = (sq: number, color: number) =>
  (color === WHITE ? 7 - rankOf(sq) : rankOf(sq)) * 8 + fileOf(sq);

/** Scores a quiet position for the side to move, in hundredths of a pawn. */
export function evaluate(position: Position): number {
  const { board } = position;
  // Pawns by file, with one empty file each side: how many, and the least advanced
  // rank for White or the most advanced for Black (what blocks an enemy pawn).
  const count = [new Int8Array(10), new Int8Array(10)];
  const lowest = new Int8Array(10).fill(7);
  const highest = new Int8Array(10);
  const pawns: number[] = [];
  const bishops = [0, 0];
  let score = 0;
  let phase = 0;
  let minors = 0;

  for (let sq = 0; sq < 120; sq++) {
    const piece = board[sq];
    if (!onBoard(sq) || !piece) continue;
    const type = typeOf(piece);
    if (type === KING) continue;
    const color = colorOf(piece);
    const value = VALUES[type] + PLACES[type][placeIndex(sq, color)];
    score += color === WHITE ? value : -value;
    phase += PHASE[type];
    if (type === PAWN) {
      const file = fileOf(sq) + 1;
      pawns.push(sq);
      count[color >> 3][file]++;
      if (color === WHITE) lowest[file] = Math.min(lowest[file], rankOf(sq));
      else highest[file] = Math.max(highest[file], rankOf(sq));
    } else if (type === BISHOP) {
      bishops[color >> 3]++;
      minors++;
    } else if (type === KNIGHT) minors++;
  }

  // At most one bishop or knight on the board: nobody can win.
  if (!pawns.length && phase === minors && minors <= 1) return 0;

  for (const sq of pawns) {
    const color = colorOf(board[sq]);
    const file = fileOf(sq) + 1;
    const rank = rankOf(sq);
    const mine = count[color >> 3];
    let value = 0;
    if (mine[file] > 1) value -= 10;
    if (!mine[file - 1] && !mine[file + 1]) value -= 12;
    const passed = color === WHITE
      ? Math.max(highest[file - 1], highest[file], highest[file + 1]) <= rank
      : Math.min(lowest[file - 1], lowest[file], lowest[file + 1]) >= rank;
    if (passed) value += PASSED[color === WHITE ? rank : 7 - rank];
    score += color === WHITE ? value : -value;
  }
  if (bishops[0] > 1) score += 30;
  if (bishops[1] > 1) score -= 30;

  const middle = Math.min(phase, 24) / 24;
  const kingPlace = (color: typeof WHITE | typeof BLACK) => {
    const i = placeIndex(position.kingSquare(color), color);
    return PLACES[KING][i] * middle + KING_IN_ENDGAME[i] * (1 - middle);
  };
  score += kingPlace(WHITE) - kingPlace(BLACK);

  // With a won endgame, push the losing king to the edge and bring ours closer.
  if (middle < 0.4 && Math.abs(score) > 300) {
    const [winner, loser] = score > 0 ? [WHITE, BLACK] : [BLACK, WHITE];
    const w = position.kingSquare(winner);
    const l = position.kingSquare(loser);
    const edge = Math.abs(fileOf(l) - 3.5) + Math.abs(rankOf(l) - 3.5);
    const apart = Math.max(Math.abs(fileOf(w) - fileOf(l)), Math.abs(rankOf(w) - rankOf(l)));
    score += (edge * 8 - apart * 8) * (score > 0 ? 1 : -1);
  }

  return Math.round(position.turn === WHITE ? score : -score);
}
