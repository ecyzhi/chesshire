import { BISHOP, BLACK, KING, KNIGHT, PAWN, QUEEN, ROOK, colorOf, typeOf } from '../engine/position';
import type { Piece, PieceType } from '../engine/position';

/** Piece artwork, drawn for this game on a 100 x 100 grid. `d` marks inner detail. */
const FOOT = '<path d="M25 78h50q5 0 5 5v7H20v-7q0-5 5-5z"/>';
const SHAPES: Record<PieceType, string> = {
  [PAWN]: `<path d="M41 47h18c0 13 5 21 13 31H28c8-10 13-18 13-31z"/><circle cx="50" cy="35" r="15"/>${FOOT}`,
  [ROOK]: `<path d="M35 44h30l4 34H31z"/><path d="M26 18h13v9h6v-9h10v9h6v-9h13v20l-8 9H34l-8-9z"/>${FOOT}`,
  [BISHOP]: `<path d="M50 20c16 12 22 24 17 36-2 5-4 7-5 9l5 13H33l5-13c-1-2-3-4-5-9-5-12 1-24 17-36z"/><circle cx="50" cy="15" r="6"/><path class="d" d="M58 33L47 48"/>${FOOT}`,
  [KNIGHT]: `<path d="M32 78c0-15 15-20 17-33-5 5-11 6-15 7-3 6-10 7-14 2-3-4-2-8 1-12l13-18 2-13 11 9c22 1 33 20 29 58z"/><circle class="dot" cx="42" cy="32" r="3.5"/><path class="d" d="M59 29c8 8 11 20 10 35"/>${FOOT}`,
  [QUEEN]: `<path d="M20 32l15 19 3-27 12 25 12-25 3 27 15-19-9 46H29z"/><circle cx="19" cy="29" r="6"/><circle cx="38" cy="19" r="6"/><circle cx="62" cy="19" r="6"/><circle cx="81" cy="29" r="6"/><path class="d" d="M32 67h36"/>${FOOT}`,
  [KING]: `<path d="M50 6v24M40 15h20" class="cross"/><path d="M50 42c5-9 13-12 21-9 13 5 13 20 0 34l-2 11H31l-2-11c-13-14-13-29 0-34 8-3 16 0 21 9z"/><path d="M50 26c8 7 8 15 0 24-8-9-8-17 0-24z"/><path class="d" d="M33 67h34"/>${FOOT}`,
};

export const PIECE_NAMES: Record<PieceType, string> = {
  [PAWN]: 'pawn', [KNIGHT]: 'knight', [BISHOP]: 'bishop',
  [ROOK]: 'rook', [QUEEN]: 'queen', [KING]: 'king',
};

export const pieceName = (p: Piece) =>
  `${colorOf(p) === BLACK ? 'black' : 'white'} ${PIECE_NAMES[typeOf(p)]}`;

export const pieceSvg = (p: Piece) =>
  `<svg class="art ${colorOf(p) === BLACK ? 'black' : 'white'}" viewBox="0 0 100 100" aria-hidden="true">${SHAPES[typeOf(p)]}</svg>`;
