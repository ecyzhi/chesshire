import { VALUES } from '../ai/evaluate';
import {
  BISHOP, DIAGONALS, KING, KNIGHT, KNIGHT_STEPS, PAWN, QUEEN, ROOK, STRAIGHTS, WHITE,
  colorOf, fileOf, onBoard, other, rankOf, typeOf,
} from '../engine/position';
import type { Move, Piece, Position } from '../engine/position';

/** A pattern that a move has just made on the board. Squares are where the pieces stand. */
export type Tactic =
  | { kind: 'fork'; by: number; targets: number[] }
  | { kind: 'pin' | 'skewer'; by: number; front: number; behind: number }
  | { kind: 'discovered'; by: number; target: number; moved: number }
  | { kind: 'back-rank' };

const directions = (piece: Piece) => {
  const type = typeOf(piece);
  return type === BISHOP ? DIAGONALS
    : type === ROOK ? STRAIGHTS
    : type === QUEEN ? [...DIAGONALS, ...STRAIGHTS] : [];
};

/** The first piece from a square in one direction, or -1. */
function firstPiece(board: Uint8Array, from: number, step: number): number {
  let sq = from + step;
  while (onBoard(sq) && !board[sq]) sq += step;
  return onBoard(sq) ? sq : -1;
}

/** The squares with a piece on them, of either color, that this piece attacks. */
function attackedPieces({ board }: Position, from: number): number[] {
  const piece = board[from];
  const type = typeOf(piece);
  if (directions(piece).length) {
    return directions(piece).map((step) => firstPiece(board, from, step)).filter((sq) => sq >= 0);
  }
  const forward = colorOf(piece) === WHITE ? 16 : -16;
  const steps = type === PAWN ? [forward - 1, forward + 1]
    : type === KNIGHT ? KNIGHT_STEPS : [...DIAGONALS, ...STRAIGHTS];
  return steps.map((step) => from + step).filter((sq) => onBoard(sq) && board[sq]);
}

/** The enemy pieces that this piece could win by taking them. */
export function threats(position: Position, from: number): number[] {
  const piece = position.board[from];
  const them = other(colorOf(piece));
  return attackedPieces(position, from).filter((sq) => {
    const target = position.board[sq];
    if (colorOf(target) !== them) return false;
    if (typeOf(target) === KING) return true;
    // A king's capture is only worth something, and only allowed, if nothing protects the piece.
    const unprotected = !position.isAttacked(sq, them);
    if (typeOf(piece) === KING) return unprotected && typeOf(target) !== PAWN;
    if (typeOf(target) === PAWN) return false;
    return unprotected || VALUES[typeOf(target)] > VALUES[typeOf(piece)] + 50;
  });
}

/** Finds the pattern that `move` made. The move must be the last one made. */
export function findTactic(position: Position, move: Move): Tactic | null {
  const { board } = position;
  const us = colorOf(move.piece);
  const replies = position.legalMoves();
  if (isBackRankMate(position, move, replies)) return { kind: 'back-rank' };
  if (!replies.length) return null;
  const value = (piece: Piece) => (typeOf(piece) === KING ? 10_000 : VALUES[typeOf(piece)]);
  /** True if the enemy can take this piece without losing more than it gains. */
  const canBeTaken = (sq: number) => replies.some((m) => m.captured && m.capturedOn === sq
    && (!position.isAttacked(sq, us) || value(m.piece) <= value(board[sq]) + 50));

  if (!canBeTaken(move.to)) {
    const targets = threats(position, move.to);
    if (targets.length > 1) return { kind: 'fork', by: move.to, targets };
    const line = findLine(position, move.to);
    if (line) return line;
  }

  // A piece behind the one that moved may now see further. Castling does not count.
  if (move.rook) return null;
  for (let by = 0; by < 120; by++) {
    if (!onBoard(by) || by === move.to || !board[by] || colorOf(board[by]) !== us) continue;
    if (!directions(board[by]).length) continue;
    const target = threats(position, by).find((sq) => isBetween(move.from, by, sq));
    if (target !== undefined && !canBeTaken(by)) {
      return { kind: 'discovered', by, target, moved: move.to };
    }
  }
  return null;
}

/** Two enemy pieces in a row, seen from a bishop, rook or queen. */
function findLine(position: Position, by: number): Tactic | null {
  const { board } = position;
  const piece = board[by];
  const us = colorOf(piece);
  const them = other(us);
  const value = (sq: number) => (typeOf(board[sq]) === KING ? 10_000 : VALUES[typeOf(board[sq])]);
  for (const step of directions(piece)) {
    const front = firstPiece(board, by, step);
    if (front < 0 || colorOf(board[front]) !== them || typeOf(board[front]) === PAWN) continue;
    const behind = firstPiece(board, front, step);
    if (behind < 0 || colorOf(board[behind]) !== them || typeOf(board[behind]) === PAWN) continue;
    const mine = VALUES[typeOf(piece)];
    // The piece behind is only at risk if taking it would gain something.
    const gains = value(behind) > mine + 50 || !position.isAttacked(behind, them);
    if (!gains) continue;
    if (value(behind) > value(front) + 50) return { kind: 'pin', by, front, behind };
    if (value(front) > value(behind) + 50 && value(front) > mine + 50) {
      return { kind: 'skewer', by, front, behind };
    }
  }
  return null;
}

/** True if `sq` is strictly between two squares on one line. */
function isBetween(sq: number, a: number, b: number): boolean {
  const files = fileOf(b) - fileOf(a);
  const ranks = rankOf(b) - rankOf(a);
  const step = Math.sign(ranks) * 16 + Math.sign(files);
  for (let at = a + step; at !== b && onBoard(at); at += step) if (at === sq) return true;
  return false;
}

/** Checkmate along the last row, with the king shut in by its own pawns. */
function isBackRankMate(position: Position, move: Move, replies: Move[]): boolean {
  if (replies.length || !position.inCheck()) return false;
  const them = other(colorOf(move.piece));
  const king = position.kingSquare(them);
  const home = them === WHITE ? 0 : 7;
  const type = typeOf(position.board[move.to]);
  if (rankOf(king) !== home || rankOf(move.to) !== home || (type !== ROOK && type !== QUEEN)) return false;
  const forward = them === WHITE ? 16 : -16;
  const pawns = [-1, 0, 1].filter((side) => {
    const sq = king + forward + side;
    return onBoard(sq) && position.board[sq] === (PAWN | them);
  });
  return pawns.length >= 2;
}

/** The arrows that show a tactic on the board. */
export function tacticArrows(tactic: Tactic): [from: number, to: number][] {
  switch (tactic.kind) {
    case 'fork': return tactic.targets.map((sq) => [tactic.by, sq]);
    case 'pin':
    case 'skewer': return [[tactic.by, tactic.behind]];
    case 'discovered': return [[tactic.by, tactic.target]];
    case 'back-rank': return [];
  }
}

/** Where the pieces of a tactic stand. */
export function tacticSquares(tactic: Tactic): number[] {
  switch (tactic.kind) {
    case 'fork': return [tactic.by, ...tactic.targets];
    case 'pin':
    case 'skewer': return [tactic.by, tactic.front, tactic.behind];
    case 'discovered': return [tactic.by, tactic.target];
    case 'back-rank': return [];
  }
}
