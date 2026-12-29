import { notation } from './notation';
import { BLACK, Position, WHITE, colorOf } from './position';
import type { Color, Move, Piece } from './position';

export type Result =
  | { kind: 'checkmate'; winner: Color }
  | { kind: 'draw'; reason: 'stalemate' | 'material' | 'repetition' | 'fifty-moves' };

/** One game of standard chess: the position, its history and its result. */
export class Game {
  readonly position: Position;
  readonly moves: Move[] = [];
  /** The moves in standard notation. */
  readonly notation: string[] = [];
  legal: Move[];
  result: Result | null = null;
  /** How often each position has occurred, and the positions in order. */
  private seen = new Map<string, number>();
  private keys: string[] = [];

  /** @param fen The position to start from, if not the usual one. */
  constructor(readonly fen?: string) {
    this.position = new Position(fen);
    this.legal = this.position.legalMoves();
    this.update();
  }

  get turn(): Color {
    return this.position.turn;
  }

  /** Legal moves from a square. A promotion gives one move for each new piece. */
  movesFrom(sq: number): Move[] {
    return this.result ? [] : this.legal.filter((m) => m.from === sq);
  }

  /** Plays a move taken from `legal`. */
  play(move: Move): void {
    if (this.result || !this.legal.includes(move)) throw new Error('That move is not legal');
    this.position.make(move);
    this.moves.push(move);
    this.notation.push(notation(move, this.legal, this.position));
    this.legal = this.position.legalMoves();
    this.update();
  }

  /** Takes back the last move and returns it. */
  undo(): Move | null {
    const move = this.moves.pop();
    if (!move) return null;
    this.notation.pop();
    const key = this.keys.pop()!;
    this.seen.set(key, this.seen.get(key)! - 1);
    this.position.unmake(move);
    this.legal = this.position.legalMoves();
    // Play went on from here, so the game was not over.
    this.result = null;
    return move;
  }

  /** The pieces of this color that have been captured, strongest first. */
  captured(color: Color): Piece[] {
    return this.moves
      .map((m) => m.captured)
      .filter((p) => p !== 0 && colorOf(p) === color)
      .sort((a, b) => b - a);
  }

  private update(): void {
    const { position } = this;
    const key = position.repetitionKey();
    const count = (this.seen.get(key) ?? 0) + 1;
    this.seen.set(key, count);
    this.keys.push(key);

    if (this.legal.length === 0) {
      this.result = position.inCheck()
        ? { kind: 'checkmate', winner: position.turn === WHITE ? BLACK : WHITE }
        : { kind: 'draw', reason: 'stalemate' };
    } else if (position.insufficientMaterial()) {
      this.result = { kind: 'draw', reason: 'material' };
    } else if (count >= 3) {
      this.result = { kind: 'draw', reason: 'repetition' };
    } else if (position.halfmoves >= 100) {
      this.result = { kind: 'draw', reason: 'fifty-moves' };
    }
  }
}
