import { KING, PAWN, QUEEN, Position, colorOf, fileOf, parseSquare, rankOf, typeOf } from '../engine/position';
import type { Move } from '../engine/position';

/**
 * The named openings, from the Lichess list (https://github.com/lichess-org/chess-openings,
 * CC0). It knows positions rather than sequences, so it also recognizes an opening
 * that was reached by moves in another order.
 */
export class Book {
  /** How many named openings pass through each position. */
  private lines = new Map<string, number>();
  private names = new Map<string, string>();

  /** @param text One opening a line: its name, a tab, and its moves as pairs of squares. */
  constructor(text: string) {
    const position = new Position();
    // The list is sorted, so most lines begin like the one before.
    const played: { text: string; move: Move; key: string }[] = [];
    for (const line of text.trim().split('\n')) {
      const [name, moves] = line.split('\t');
      const steps = moves.match(/.{4}/g)!;
      let same = 0;
      while (same < played.length && played[same].text === steps[same]) same++;
      while (played.length > same) position.unmake(played.pop()!.move);
      for (const step of steps.slice(same)) {
        const move = readMove(position, step);
        position.make(move);
        played.push({ text: step, move, key: keyOf(position) });
      }
      for (const { key } of played) this.lines.set(key, (this.lines.get(key) ?? 0) + 1);
      const { key } = played.at(-1)!;
      // The first name is the plainest when two openings meet in one position.
      if (!this.names.has(key)) this.names.set(key, name);
    }
  }

  /** The name of exactly this position. */
  name(position: Position): string | undefined {
    return this.names.get(keyOf(position));
  }

  /** How many named openings pass through this position. 0 if it is not a known one. */
  weight(position: Position): number {
    return this.lines.get(keyOf(position)) ?? 0;
  }

  /** The moves that stay in a known opening, with how many openings each leads to. */
  moves(position: Position, legal: Move[]): { move: Move; weight: number }[] {
    return legal.map((move) => {
      position.make(move);
      const weight = this.weight(position);
      position.unmake(move);
      return { move, weight };
    }).filter(({ weight }) => weight > 0);
  }
}

/** Leaves out the en passant square, which would tell apart orders of the same moves. */
const keyOf = (position: Position) => position.fen(false).split(' ', 3).join(' ');

function readMove({ board }: Position, text: string): Move {
  const from = parseSquare(text.slice(0, 2));
  const to = parseSquare(text.slice(2));
  const piece = board[from];
  const type = typeOf(piece);
  const enPassant = type === PAWN && fileOf(from) !== fileOf(to) && !board[to];
  const capturedOn = enPassant ? (from & 0x70) | fileOf(to) : to;
  const castles = type === KING && Math.abs(to - from) === 2;
  return {
    from, to, piece, captured: board[capturedOn], capturedOn,
    promotion: type === PAWN && rankOf(to) === (colorOf(piece) ? 0 : 7) ? QUEEN : 0,
    ...(castles && { rook: to > from ? { from: from + 3, to: from + 1 } : { from: from - 4, to: from - 1 } }),
  };
}

/** "Italian Game: Two Knights Defense, Fried Liver" is a branch of the "Italian Game". */
export function splitName(name: string): { family: string; branch?: string } {
  const [family, rest] = name.split(': ');
  const branch = rest?.split(', ')[0];
  return { family, branch: branch === 'Normal Variation' || branch === 'Main Line' ? undefined : branch };
}
