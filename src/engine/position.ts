/**
 * Chess rules on a 0x88 board: a square is `rank * 16 + file`, and any index
 * with a bit of 0x88 set is off the board. This file has no DOM dependency so
 * that it can also run in a web worker.
 */

export type Color = 0 | 8;
export const WHITE: Color = 0;
export const BLACK: Color = 8;

export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6;
export type Promotion = 2 | 3 | 4 | 5;

/** 0 for an empty square, otherwise `type | color`. */
export type Piece = number;

export const typeOf = (p: Piece) => (p & 7) as PieceType;
export const colorOf = (p: Piece) => (p & 8) as Color;
export const other = (c: Color) => (c ^ 8) as Color;
export const fileOf = (sq: number) => sq & 7;
export const rankOf = (sq: number) => sq >> 4;
export const square = (file: number, rank: number) => rank * 16 + file;
export const onBoard = (sq: number) => (sq & 0x88) === 0;
export const squareName = (sq: number) => 'abcdefgh'[fileOf(sq)] + (rankOf(sq) + 1);
export const parseSquare = (s: string) => square(s.charCodeAt(0) - 97, Number(s[1]) - 1);

export interface Move {
  from: number;
  to: number;
  piece: Piece;
  /** The captured piece, or 0. */
  captured: Piece;
  /** Where the captured piece stood. Differs from `to` only in en passant. */
  capturedOn: number;
  /** The new piece type, or 0. */
  promotion: Promotion | 0;
  /** The rook's part of a castling move. */
  rook?: { from: number; to: number };
}

const W_KING = 1;
const W_QUEEN = 2;
const B_KING = 4;
const B_QUEEN = 8;

export const KNIGHT_STEPS = [-33, -31, -18, -14, 14, 18, 31, 33];
export const DIAGONALS = [-17, -15, 15, 17];
export const STRAIGHTS = [-16, -1, 1, 16];
const ALL_DIRECTIONS = [...DIAGONALS, ...STRAIGHTS];
const PROMOTIONS: Promotion[] = [QUEEN, ROOK, BISHOP, KNIGHT];

/** Castling rights that are lost when a piece leaves or lands on a square. */
const RIGHTS_LOST = new Uint8Array(128);
RIGHTS_LOST[parseSquare('e1')] = W_KING | W_QUEEN;
RIGHTS_LOST[parseSquare('h1')] = W_KING;
RIGHTS_LOST[parseSquare('a1')] = W_QUEEN;
RIGHTS_LOST[parseSquare('e8')] = B_KING | B_QUEEN;
RIGHTS_LOST[parseSquare('h8')] = B_KING;
RIGHTS_LOST[parseSquare('a8')] = B_QUEEN;

const LETTERS = '.pnbrqk';
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/**
 * Random numbers that identify a position when combined with XOR. Two 32-bit
 * halves make an accidental match between positions very unlikely.
 */
let seed = 0x2f6e2b1;
const randomTable = (size: number) =>
  Int32Array.from({ length: size }, () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed;
  });
const PIECE_LOW = randomTable(16 * 128);
const PIECE_HIGH = randomTable(16 * 128);
/** 0-15 castling rights, 16-23 en passant file, 24 black to move. */
const STATE_LOW = randomTable(25);
const STATE_HIGH = randomTable(25);

interface Undo {
  hashLow: number;
  hashHigh: number;
  castling: number;
  enPassant: number;
  halfmoves: number;
}

export class Position {
  readonly board = new Uint8Array(128);
  turn: Color = WHITE;
  /** Half-moves since the last capture or pawn move. */
  halfmoves = 0;
  fullmoves = 1;
  /** Identifies the position, side to move and rights included. */
  hashLow = 0;
  hashHigh = 0;
  private castling = 0;
  /** The square a pawn just skipped, or -1. */
  private enPassant = -1;
  /** King squares, indexed by `color >> 3`. */
  private kings = [-1, -1];
  private undoStack: Undo[] = [];

  constructor(fen = START_FEN) {
    const [placement, turn, castling, ep, half, full] = fen.split(' ');
    placement.split('/').forEach((row, i) => {
      let file = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') {
          file += Number(ch);
          continue;
        }
        const type = LETTERS.indexOf(ch.toLowerCase());
        const color = ch === ch.toLowerCase() ? BLACK : WHITE;
        const sq = square(file++, 7 - i);
        this.board[sq] = type | color;
        if (type === KING) this.kings[color >> 3] = sq;
      }
    });
    this.turn = turn === 'b' ? BLACK : WHITE;
    for (const ch of castling ?? '-') {
      const bit = 'KQkq'.indexOf(ch);
      if (bit >= 0) this.castling |= 1 << bit;
    }
    this.enPassant = ep && ep !== '-' ? parseSquare(ep) : -1;
    this.halfmoves = Number(half ?? 0);
    this.fullmoves = Number(full ?? 1);
    for (let sq = 0; sq < 128; sq++) {
      if (onBoard(sq) && this.board[sq]) this.togglePiece(this.board[sq], sq);
    }
    this.toggleState();
  }

  kingSquare(color: Color): number {
    return this.kings[color >> 3];
  }

  isAttacked(sq: number, by: Color): boolean {
    const { board } = this;
    // A pawn attacks forwards, so look one rank back from its point of view.
    const back = by === WHITE ? -16 : 16;
    for (const side of [-1, 1]) {
      const from = sq + back + side;
      if (onBoard(from) && board[from] === (PAWN | by)) return true;
    }
    for (const step of KNIGHT_STEPS) {
      const from = sq + step;
      if (onBoard(from) && board[from] === (KNIGHT | by)) return true;
    }
    for (let d = 0; d < 8; d++) {
      const step = ALL_DIRECTIONS[d];
      const slider = d < 4 ? BISHOP : ROOK;
      let from = sq + step;
      if (onBoard(from) && board[from] === (KING | by)) return true;
      while (onBoard(from)) {
        const p = board[from];
        if (p) {
          if (p === (slider | by) || p === (QUEEN | by)) return true;
          break;
        }
        from += step;
      }
    }
    return false;
  }

  inCheck(color: Color = this.turn): boolean {
    return this.isAttacked(this.kingSquare(color), other(color));
  }

  legalMoves(): Move[] {
    const us = this.turn;
    return this.pseudoLegalMoves().filter((move) => {
      this.make(move);
      const legal = !this.inCheck(us);
      this.unmake(move);
      return legal;
    });
  }

  /** Makes a pseudo-legal move, or returns false and changes nothing if it is illegal. */
  tryMake(move: Move): boolean {
    this.make(move);
    if (!this.inCheck(other(this.turn))) return true;
    this.unmake(move);
    return false;
  }

  /** Passes the turn. Only useful inside a search; undo it with `unmakePass`. */
  makePass(): void {
    this.pushUndo();
    this.toggleState();
    this.enPassant = -1;
    this.halfmoves++;
    this.turn = other(this.turn);
    this.toggleState();
  }

  unmakePass(): void {
    this.turn = other(this.turn);
    this.popUndo();
  }

  make(move: Move): void {
    const { board } = this;
    const us = this.turn;
    this.pushUndo();
    this.toggleState();
    if (move.captured) {
      board[move.capturedOn] = 0;
      this.togglePiece(move.captured, move.capturedOn);
    }
    const placed = move.promotion ? move.promotion | us : move.piece;
    board[move.from] = 0;
    this.togglePiece(move.piece, move.from);
    board[move.to] = placed;
    this.togglePiece(placed, move.to);
    if (move.rook) {
      board[move.rook.from] = 0;
      this.togglePiece(ROOK | us, move.rook.from);
      board[move.rook.to] = ROOK | us;
      this.togglePiece(ROOK | us, move.rook.to);
    }
    const type = typeOf(move.piece);
    if (type === KING) this.kings[us >> 3] = move.to;
    this.castling &= ~(RIGHTS_LOST[move.from] | RIGHTS_LOST[move.to]);
    const doubleStep = type === PAWN && Math.abs(move.to - move.from) === 32;
    this.enPassant = doubleStep ? (move.from + move.to) / 2 : -1;
    this.halfmoves = type === PAWN || move.captured ? 0 : this.halfmoves + 1;
    if (us === BLACK) this.fullmoves++;
    this.turn = other(us);
    this.toggleState();
  }

  /** Takes back `move`, which must be the last move made. */
  unmake(move: Move): void {
    const { board } = this;
    const us = other(this.turn);
    this.turn = us;
    this.popUndo();
    if (us === BLACK) this.fullmoves--;
    if (move.rook) {
      board[move.rook.to] = 0;
      board[move.rook.from] = ROOK | us;
    }
    board[move.to] = 0;
    board[move.from] = move.piece;
    if (move.captured) board[move.capturedOn] = move.captured;
    if (typeOf(move.piece) === KING) this.kings[us >> 3] = move.from;
  }

  /** True when neither side has the pieces to ever give checkmate. */
  insufficientMaterial(): boolean {
    let knights = 0;
    const bishopShades = new Set<number>();
    let bishops = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (!onBoard(sq) || !this.board[sq]) continue;
      const type = typeOf(this.board[sq]);
      if (type === KING) continue;
      if (type === KNIGHT) knights++;
      else if (type === BISHOP) {
        bishops++;
        bishopShades.add((fileOf(sq) + rankOf(sq)) & 1);
      } else return false;
    }
    if (knights === 0) return bishopShades.size <= 1;
    return knights === 1 && bishops === 0;
  }

  /**
   * Identifies a position for the repetition rule. The en passant square counts
   * only when the capture is really possible.
   */
  repetitionKey(): string {
    const canTakeEnPassant =
      this.enPassant >= 0 &&
      this.legalMoves().some((m) => m.captured !== 0 && m.capturedOn !== m.to);
    return this.fen(canTakeEnPassant).split(' ').slice(0, 4).join(' ');
  }

  fen(includeEnPassant = true): string {
    const rows: string[] = [];
    for (let rank = 7; rank >= 0; rank--) {
      let row = '';
      let empty = 0;
      for (let file = 0; file < 8; file++) {
        const p = this.board[square(file, rank)];
        if (!p) {
          empty++;
          continue;
        }
        if (empty) row += empty;
        empty = 0;
        const letter = LETTERS[typeOf(p)];
        row += colorOf(p) === WHITE ? letter.toUpperCase() : letter;
      }
      rows.push(row + (empty || ''));
    }
    const rights = [...'KQkq'].filter((_, i) => this.castling & (1 << i)).join('') || '-';
    const ep = includeEnPassant && this.enPassant >= 0 ? squareName(this.enPassant) : '-';
    const turn = this.turn === WHITE ? 'w' : 'b';
    return [rows.join('/'), turn, rights, ep, this.halfmoves, this.fullmoves].join(' ');
  }

  private pushUndo(): void {
    this.undoStack.push({
      hashLow: this.hashLow,
      hashHigh: this.hashHigh,
      castling: this.castling,
      enPassant: this.enPassant,
      halfmoves: this.halfmoves,
    });
  }

  private popUndo(): void {
    const undo = this.undoStack.pop()!;
    this.hashLow = undo.hashLow;
    this.hashHigh = undo.hashHigh;
    this.castling = undo.castling;
    this.enPassant = undo.enPassant;
    this.halfmoves = undo.halfmoves;
  }

  private togglePiece(piece: Piece, sq: number): void {
    this.hashLow ^= PIECE_LOW[piece * 128 + sq];
    this.hashHigh ^= PIECE_HIGH[piece * 128 + sq];
  }

  /** Adds the turn, rights and en passant file to the hash, or takes them out. */
  private toggleState(): void {
    const toggle = (i: number) => {
      this.hashLow ^= STATE_LOW[i];
      this.hashHigh ^= STATE_HIGH[i];
    };
    toggle(this.castling);
    if (this.enPassant >= 0) toggle(16 + fileOf(this.enPassant));
    if (this.turn === BLACK) toggle(24);
  }

  /** Moves that follow how pieces move but may leave the king in check. */
  pseudoLegalMoves(): Move[] {
    const { board, turn: us } = this;
    const moves: Move[] = [];
    const add = (from: number, to: number) =>
      moves.push({
        from, to, piece: board[from], captured: board[to], capturedOn: to, promotion: 0,
      });

    for (let from = 0; from < 128; from++) {
      if (!onBoard(from)) continue;
      const piece = board[from];
      if (!piece || colorOf(piece) !== us) continue;
      const type = typeOf(piece);
      if (type === PAWN) {
        this.pawnMoves(from, moves);
        continue;
      }
      const steps =
        type === KNIGHT ? KNIGHT_STEPS
        : type === BISHOP ? DIAGONALS
        : type === ROOK ? STRAIGHTS
        : ALL_DIRECTIONS;
      const slides = type === BISHOP || type === ROOK || type === QUEEN;
      for (const step of steps) {
        let to = from + step;
        while (onBoard(to)) {
          const target = board[to];
          if (!target || colorOf(target) !== us) add(from, to);
          if (target || !slides) break;
          to += step;
        }
      }
      if (type === KING) this.castlingMoves(from, moves);
    }
    return moves;
  }

  private pawnMoves(from: number, moves: Move[]): void {
    const { board, turn: us } = this;
    const piece = board[from];
    const forward = us === WHITE ? 16 : -16;
    const lastRank = us === WHITE ? 7 : 0;
    const firstRank = us === WHITE ? 1 : 6;
    const add = (to: number, captured: Piece, capturedOn: number) => {
      if (rankOf(to) === lastRank) {
        for (const promotion of PROMOTIONS) {
          moves.push({ from, to, piece, captured, capturedOn, promotion });
        }
      } else {
        moves.push({ from, to, piece, captured, capturedOn, promotion: 0 });
      }
    };

    const one = from + forward;
    if (onBoard(one) && !board[one]) {
      add(one, 0, one);
      const two = one + forward;
      if (rankOf(from) === firstRank && !board[two]) add(two, 0, two);
    }
    for (const side of [-1, 1]) {
      const to = one + side;
      if (!onBoard(to)) continue;
      const target = board[to];
      if (target && colorOf(target) !== us) add(to, target, to);
      else if (!target && to === this.enPassant) add(to, PAWN | other(us), to - forward);
    }
  }

  private castlingMoves(from: number, moves: Move[]): void {
    const { board, turn: us } = this;
    const [kingSide, queenSide] = us === WHITE ? [W_KING, W_QUEEN] : [B_KING, B_QUEEN];
    if (!(this.castling & (kingSide | queenSide)) || this.inCheck(us)) return;
    const them = other(us);
    const add = (to: number, rookFrom: number, rookTo: number) =>
      moves.push({
        from, to, piece: board[from], captured: 0, capturedOn: to, promotion: 0,
        rook: { from: rookFrom, to: rookTo },
      });
    // The destination square itself is covered by the usual legality check.
    if (this.castling & kingSide && !board[from + 1] && !board[from + 2]
        && !this.isAttacked(from + 1, them)) {
      add(from + 2, from + 3, from + 1);
    }
    if (this.castling & queenSide && !board[from - 1] && !board[from - 2] && !board[from - 3]
        && !this.isAttacked(from - 1, them)) {
      add(from - 2, from - 4, from - 1);
    }
  }
}
