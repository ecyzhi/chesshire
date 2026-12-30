import { VALUES } from '../ai/evaluate';
import {
  KING, PAWN, QUEEN, ROOK, WHITE, BISHOP, KNIGHT, colorOf, fileOf, onBoard, other, rankOf, square, squareName, typeOf,
} from '../engine/position';
import type { Color, Move, Position } from '../engine/position';
import { PIECE_NAMES } from '../ui/pieces';
import { findTactic, threats } from './tactics';
import type { Tactic } from './tactics';

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** A move in words, such as "Knight to f3". */
export function sayMove(move: Move): string {
  if (move.rook) return fileOf(move.to) === 6 ? 'Castle with the near rook' : 'Castle with the far rook';
  const action = move.captured ? `takes the ${PIECE_NAMES[typeOf(move.captured)]} on` : 'to';
  const queen = move.promotion ? `, and make a ${PIECE_NAMES[move.promotion]}` : '';
  return `${capital(PIECE_NAMES[typeOf(move.piece)])} ${action} ${squareName(move.to)}${queen}`;
}

/** Joins pieces that belong to one side: "queen and rook", or "two rooks". */
function list(position: Position, squares: number[]): string {
  const names = squares.map((sq) => typeOf(position.board[sq])).sort((a, b) => b - a)
    .map((type) => PIECE_NAMES[type]);
  const groups = [...new Set(names)].map((name) => {
    const count = names.filter((n) => n === name).length;
    return count > 1 ? `${['', '', 'two', 'three', 'four'][count] ?? count} ${name}s` : name;
  });
  return groups.length > 1 ? `${groups.slice(0, -1).join(', ')} and ${groups.at(-1)}` : groups[0];
}

/** Explains a tactic on the board. `yours` is true when the person made it. */
export function sayTactic(position: Position, tactic: Tactic, yours: boolean): string {
  const [mine, their] = yours ? ['your', 'my'] : ['my', 'your'];
  const I = yours ? 'you' : 'I';
  const name = (sq: number) => PIECE_NAMES[typeOf(position.board[sq])];
  const isKing = (sq: number) => typeOf(position.board[sq]) === KING;
  switch (tactic.kind) {
    case 'fork':
      return `That is a fork: ${mine} ${name(tactic.by)} attacks ${their} ${list(position, tactic.targets)} at the same time.`;
    case 'pin':
      return isKing(tactic.behind)
        ? `That is a pin: ${their} ${name(tactic.front)} may not leave this line, because ${their} king is behind it.`
        : `That is a pin: if ${their} ${name(tactic.front)} leaves this line, ${I} can take the ${name(tactic.behind)} behind it.`;
    case 'skewer':
      return `That is a skewer: when ${their} ${name(tactic.front)} moves away, ${I} can take the ${name(tactic.behind)} behind it.`;
    case 'discovered':
      return isKing(tactic.target)
        ? `That is a discovered check: ${mine} ${name(tactic.moved)} moved out of the way, and ${mine} ${name(tactic.by)} behind it now gives check.`
        : `That is a discovered attack: ${mine} ${name(tactic.moved)} moved out of the way, and ${mine} ${name(tactic.by)} behind it now attacks ${their} ${name(tactic.target)}.`;
    case 'back-rank':
      return `That is a back-rank mate: ${their} king was shut in behind ${their} own pawns. Moving one of those pawns early on gives a king a way out.`;
  }
}

const CENTER = [square(3, 3), square(4, 3), square(3, 4), square(4, 4)];
const isMinor = (piece: number) => typeOf(piece) === KNIGHT || typeOf(piece) === BISHOP;

/** How far the game has come, judged by the pieces on the board. */
export function phaseOf(position: Position, plies: number): 'opening' | 'middlegame' | 'endgame' {
  const material = { 0: 0, 8: 0 };
  const undeveloped = { 0: 0, 8: 0 };
  for (let sq = 0; sq < 120; sq++) {
    const piece = onBoard(sq) ? position.board[sq] : 0;
    if (!piece) continue;
    const color = colorOf(piece);
    if (typeOf(piece) !== PAWN) material[color] += VALUES[typeOf(piece)];
    if (isMinor(piece) && rankOf(sq) === (color === WHITE ? 0 : 7)) undeveloped[color]++;
  }
  if (material[0] <= 1300 && material[8] <= 1300) return 'endgame';
  return plies >= 24 || (undeveloped[0] <= 1 && undeveloped[8] <= 1 && plies >= 10) ? 'middlegame' : 'opening';
}

/** The person's own pieces, other than the king, that could be lost for nothing. */
function loose(position: Position, us: Color): number[] {
  const found: number[] = [];
  for (let sq = 0; sq < 120; sq++) {
    const piece = onBoard(sq) ? position.board[sq] : 0;
    if (!piece || colorOf(piece) !== us || typeOf(piece) === KING) continue;
    if (position.isAttacked(sq, other(us)) && !position.isAttacked(sq, us)) found.push(sq);
  }
  return found;
}

/**
 * Why a move is good, for the person who may play it. It only says what is true on the
 * board, and falls back on the search when nothing simple explains the move.
 */
export function whyMove(position: Position, move: Move, plies: number): string {
  const us = colorOf(move.piece);
  const type = typeOf(move.piece);
  const name = PIECE_NAMES[type];
  const phase = phaseOf(position, plies);
  const wasChecked = position.inCheck();
  const looseBefore = loose(position, us);

  position.make(move);
  const replies = position.legalMoves();
  const tactic = findTactic(position, move);
  const tacticText = tactic && sayTactic(position, tactic, true).replace('That is', 'It makes');
  const mate = !replies.length && position.inCheck();
  const check = position.inCheck();
  const takers = replies.filter((m) => m.captured && m.capturedOn === move.to);
  const looseAfter = loose(position, us);
  const attacked = threats(position, move.to);
  const attackedNames = attacked.length ? list(position, attacked) : '';
  const watchesCenter = isMinor(move.piece) && CENTER.some((sq) => attacks(position, move.to, sq));
  position.unmake(move);

  if (mate) return 'It is checkmate.';
  if (wasChecked && !move.captured) return 'It gets your king out of check.';
  if (tactic && tactic.kind !== 'pin') return tacticText!;
  if (move.captured) {
    const taken = PIECE_NAMES[typeOf(move.captured)];
    const gain = VALUES[typeOf(move.captured)] - VALUES[type];
    if (!takers.length) return `It wins a ${taken}, because I cannot take back.`;
    if (gain > 50) return `Your ${name} is worth less than my ${taken}, so you gain even if I take back.`;
    if (gain >= -50) return `It trades your ${name} for my ${taken}, which is an even swap.`;
    return `It takes a ${taken}. I looked a few moves ahead, and this comes out best for you.`;
  }
  if (move.promotion) return 'Your pawn becomes a new piece.';
  if (looseBefore.includes(move.from) && !looseAfter.includes(move.to)) {
    return `I was attacking your ${name}, and nothing protected it. Here it is safe.`;
  }
  if (tactic) return tacticText!;
  if (move.rook) return 'Castling tucks your king away and brings your rook toward the middle.';
  const saved = looseBefore.find((sq) => sq !== move.from && !looseAfter.includes(sq));
  if (saved !== undefined) return `It protects your ${PIECE_NAMES[typeOf(position.board[saved])]} on ${squareName(saved)}, which I was attacking.`;
  if (attacked.length && !check && !takers.length) return `It attacks my ${attackedNames}.`;
  if (phase !== 'endgame' && isMinor(move.piece) && rankOf(move.from) === (us === WHITE ? 0 : 7)) {
    return `It brings out your ${name}${watchesCenter ? ', where it watches the center' : ''}. Get all your pieces into play before you attack.`;
  }
  if (phase === 'opening') {
    if (type === PAWN && CENTER.includes(move.to)) return 'It takes space in the center, which gives your pieces room.';
    if (type === PAWN && opensBishop(position, move)) return 'It opens the way for your bishop.';
  }
  if (check) return 'It gives check, so I have to deal with that first.';
  if (type === ROOK && fileOf(move.from) !== fileOf(move.to) && fileIsOpen(position, fileOf(move.to), us)) {
    return 'It puts your rook on a file with none of your pawns in the way, where it can reach far.';
  }
  if (phase === 'endgame' && type === PAWN) return 'It takes your pawn a step closer to becoming a queen.';
  if (phase === 'endgame' && type === KING) return 'In an endgame the king is a strong piece, so use it.';
  return 'I looked a few moves ahead, and this comes out best for you.';
}

/**
 * What a move of either side does, once it has been made. It names the sides by their
 * color, and says nothing when nothing simple is true of the move.
 */
export function tellMove(position: Position, move: Move, plies: number): string {
  const us = colorOf(move.piece);
  const [we, they] = us === WHITE ? ['White', 'Black'] : ['Black', 'White'];
  const type = typeOf(move.piece);
  const name = PIECE_NAMES[type];
  const { board } = position;
  const replies = position.legalMoves();
  const check = position.inCheck();
  const tactic = findTactic(position, move);
  if (check && !replies.length) {
    return tactic?.kind === 'back-rank'
      ? `Checkmate. The king was shut in behind its own pawns, which is called a back-rank mate.` : 'Checkmate.';
  }
  const at = (sq: number) => PIECE_NAMES[typeOf(board[sq])];
  if (tactic?.kind === 'fork') return `A fork: it attacks the ${list(position, tactic.targets)} at the same time.`;
  if (tactic?.kind === 'discovered') {
    return `A discovered ${typeOf(board[tactic.target]) === KING ? 'check' : 'attack'}: it uncovers the ${at(tactic.by)} behind it, which now attacks the ${at(tactic.target)}.`;
  }
  if (tactic?.kind === 'skewer') return `A skewer: when the ${at(tactic.front)} moves away, the ${at(tactic.behind)} behind it can be taken.`;
  if (move.captured) {
    const taken = PIECE_NAMES[typeOf(move.captured)];
    const back = replies.some((m) => m.captured && m.capturedOn === move.to);
    return back ? `${we} takes a ${taken}, and ${they} can take back.` : `${we} takes a ${taken}, and ${they} cannot take back.`;
  }
  if (tactic?.kind === 'pin') {
    return typeOf(board[tactic.behind]) === KING
      ? `A pin: the ${at(tactic.front)} may not leave this line, because the king is behind it.`
      : `A pin: if the ${at(tactic.front)} leaves this line, the ${at(tactic.behind)} behind it can be taken.`;
  }
  if (move.promotion) return `The pawn becomes a ${PIECE_NAMES[move.promotion]}.`;
  if (move.rook) return 'It tucks the king away and brings a rook toward the middle.';
  if (check) return `It gives check, so ${they} has to deal with that first.`;
  const attacked = threats(position, move.to);
  if (attacked.length) return `It attacks the ${list(position, attacked)}.`;
  if (phaseOf(position, plies) === 'opening') {
    const home = rankOf(move.from) === (us === WHITE ? 0 : 7);
    if (isMinor(move.piece) && home) {
      const center = CENTER.some((sq) => attacks(position, move.to, sq));
      return `It brings the ${name} into play${center ? ', where it watches the center' : ''}.`;
    }
    if (type === PAWN && CENTER.includes(move.to)) return 'It takes space in the center.';
    if (type === PAWN && opensBishop(position, move)) return 'It opens the way for a bishop.';
    if (type === PAWN && CENTER.some((sq) => pawnGuards(move, sq))) return 'It watches a center square from the side.';
    if (type === QUEEN && home) return 'The queen comes out early, where smaller pieces can chase it.';
    if (type === KING) return `${we} can no longer castle after moving the king.`;
    if (type === PAWN) return 'It does little for the center.';
  }
  return '';
}

const pawnGuards = (move: Move, sq: number) =>
  rankOf(sq) - rankOf(move.to) === (colorOf(move.piece) === WHITE ? 1 : -1)
  && Math.abs(fileOf(sq) - fileOf(move.to)) === 1;

/** True if the knight or bishop on `from` attacks `to`, whatever stands there. */
function attacks(position: Position, from: number, to: number): boolean {
  const { board } = position;
  const piece = board[from];
  const type = typeOf(piece);
  const files = Math.abs(fileOf(from) - fileOf(to));
  const ranks = Math.abs(rankOf(from) - rankOf(to));
  if (from === to) return false;
  if (type === KNIGHT) return files + ranks === 3 && files > 0 && ranks > 0;
  if (type !== BISHOP || files !== ranks) return false;
  const step = Math.sign(rankOf(to) - rankOf(from)) * 16 + Math.sign(fileOf(to) - fileOf(from));
  for (let sq = from + step; sq !== to; sq += step) if (board[sq]) return false;
  return true;
}

/** True if a bishop still at home stands diagonally behind the pawn that moves. */
function opensBishop({ board }: Position, move: Move): boolean {
  const back = colorOf(move.piece) === WHITE ? -16 : 16;
  return [-1, 1].some((side) => {
    const sq = move.from + back + side;
    return onBoard(sq) && board[sq] === (BISHOP | colorOf(move.piece));
  });
}

function fileIsOpen({ board }: Position, file: number, us: Color): boolean {
  for (let rank = 0; rank < 8; rank++) if (board[square(file, rank)] === (PAWN | us)) return false;
  return true;
}
