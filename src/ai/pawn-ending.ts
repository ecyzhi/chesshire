import {
  KING, PAWN, QUEEN, WHITE, colorOf, fileOf, onBoard, other, rankOf, typeOf,
} from '../engine/position';
import type { Color, Move, Position } from '../engine/position';

/**
 * King and pawn against king, solved exactly. The search cannot see far enough to
 * play it well, and it is the ending that beginners learn first.
 *
 * The table holds how many moves the pawn's side needs to win, or 0 for a draw. It
 * is worked out once, for a white pawn, and black pawns use it upside down.
 */
let table: Uint8Array | null = null;

const index = (king: number, pawn: number, enemy: number, pawnToMove: boolean) =>
  (((king * 64 + pawn) * 64) + enemy) * 2 + (pawnToMove ? 1 : 0);
const apart = (a: number, b: number) =>
  Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));
/** True if a white pawn attacks this square. */
const pawnHits = (pawn: number, sq: number) =>
  (sq >> 3) === (pawn >> 3) + 1 && Math.abs((sq & 7) - (pawn & 7)) === 1;

const NEIGHBORS = Array.from({ length: 64 }, (_, a) =>
  Array.from({ length: 64 }, (_, b) => b).filter((b) => apart(a, b) === 1));

function solve(): Uint8Array {
  const wins = new Uint8Array(64 * 64 * 64 * 2);
  for (let round = 1, changed = true; changed; round++) {
    changed = false;
    for (let pawn = 8; pawn < 56; pawn++) {
      for (let king = 0; king < 64; king++) {
        if (king === pawn) continue;
        for (let enemy = 0; enemy < 64; enemy++) {
          if (enemy === pawn || apart(king, enemy) < 2) continue;
          const ours = index(king, pawn, enemy, true);
          if (!wins[ours] && !pawnHits(pawn, enemy) && canWin(wins, king, pawn, enemy, round)) {
            wins[ours] = round;
            changed = true;
          }
          const theirs = index(king, pawn, enemy, false);
          if (!wins[theirs] && isLost(wins, king, pawn, enemy, round)) {
            wins[theirs] = round;
            changed = true;
          }
        }
      }
    }
  }
  return wins;
}

/** The pawn's side is to move: is there a move to a position won in an earlier round? */
function canWin(wins: Uint8Array, king: number, pawn: number, enemy: number, round: number): boolean {
  const won = (k: number, p: number) => {
    const n = wins[index(k, p, enemy, false)];
    return n > 0 && n < round;
  };
  const one = pawn + 8;
  if (one !== king && one !== enemy) {
    if (one >= 56 ? queenWins(king, one, enemy) : won(king, one)) return true;
    const two = one + 8;
    if (pawn < 16 && two !== king && two !== enemy && won(king, two)) return true;
  }
  return NEIGHBORS[king].some((k) => k !== pawn && apart(k, enemy) > 1 && won(k, pawn));
}

/** A new queen wins unless it can be taken, or leaves the enemy king without a move. */
const queenWins = (king: number, queen: number, enemy: number) =>
  (apart(queen, enemy) > 1 || apart(queen, king) === 1) && !stalemates(king, queen, enemy);

function stalemates(king: number, queen: number, enemy: number): boolean {
  const hits = (sq: number) => {
    const dx = (sq & 7) - (queen & 7);
    const dy = (sq >> 3) - (queen >> 3);
    if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return false;
    const step = Math.sign(dy) * 8 + Math.sign(dx);
    for (let at = queen + step; at !== sq; at += step) if (at === king) return false;
    return true;
  };
  if (hits(enemy)) return false;
  return NEIGHBORS[enemy].every((sq) => apart(sq, king) < 2 || (sq !== queen && hits(sq)));
}

/** The lone king is to move: does every move lose? */
function isLost(wins: Uint8Array, king: number, pawn: number, enemy: number, round: number): boolean {
  let moves = 0;
  for (const to of NEIGHBORS[enemy]) {
    if (apart(to, king) < 2 || pawnHits(pawn, to)) continue;
    if (to === pawn) return false;
    moves++;
    const n = wins[index(king, pawn, to, true)];
    if (!n || n > round) return false;
  }
  return moves > 0 || pawnHits(pawn, enemy);
}

/** The best move with king and pawn against king, or null in any other position. */
export function pawnEndingMove(position: Position): Move | null {
  let pawn = -1;
  for (let sq = 0; sq < 120; sq++) {
    const piece = onBoard(sq) ? position.board[sq] : 0;
    if (!piece || typeOf(piece) === KING) continue;
    if (typeOf(piece) !== PAWN || pawn >= 0) return null;
    pawn = sq;
  }
  if (pawn < 0) return null;
  table ??= solve();

  const side = colorOf(position.board[pawn]);
  const flat = (sq: number) => (side === WHITE ? rankOf(sq) : 7 - rankOf(sq)) * 8 + fileOf(sq);
  const attacking = position.turn === side;
  let best: Move | null = null;
  let bestScore = -Infinity;
  for (const move of position.legalMoves()) {
    if (move.promotion && move.promotion !== QUEEN) continue;
    let score: number;
    if (move.captured) score = 1000;
    else {
      const king = attacking && move.from !== pawn ? move.to : position.kingSquare(side);
      const enemy = attacking ? position.kingSquare(other(side)) : move.to;
      const at = move.from === pawn ? move.to : pawn;
      if (move.promotion) {
        score = queenWins(flat(king), flat(move.to), flat(enemy)) ? 1000 : -500;
      } else {
        const n = table[index(flat(king), flat(at), flat(enemy), !attacking)];
        // Win as fast as possible, or lose as slowly.
        score = attacking ? (n ? 500 - n : -500) : n ? n - 500 : 500;
        // Between equal moves, stay near the pawn.
        score -= distance(attacking ? king : enemy, at) / 10;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

const distance = (a: number, b: number) =>
  Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));

/** Whether the side with the pawn wins with best play. For tests. */
export function pawnWins(king: string, pawn: string, enemy: string, toMove: Color): boolean {
  table ??= solve();
  const at = (s: string) => (Number(s[1]) - 1) * 8 + s.charCodeAt(0) - 97;
  return table[index(at(king), at(pawn), at(enemy), toMove === WHITE)] > 0;
}
