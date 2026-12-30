import { BISHOP, BLACK, KING, KNIGHT, PAWN, QUEEN, ROOK, colorOf, typeOf } from '../engine/position';
import type { Piece, PieceType } from '../engine/position';

export const PIECE_NAMES: Record<PieceType, string> = {
  [PAWN]: 'pawn', [KNIGHT]: 'knight', [BISHOP]: 'bishop',
  [ROOK]: 'rook', [QUEEN]: 'queen', [KING]: 'king',
};

export const pieceName = (p: Piece) =>
  `${colorOf(p) === BLACK ? 'black' : 'white'} ${PIECE_NAMES[typeOf(p)]}`;

const ART = import.meta.glob<string>('./art/{black,white}-*.webp', { eager: true, query: '?url', import: 'default' });

/** The piece's picture. The page names the piece in words, so the picture has no text of its own. */
export const pieceArt = (p: Piece) =>
  `<img class="art" src="${ART[`./art/${pieceName(p).replace(' ', '-')}.webp`]}" alt="" draggable="false" />`;
