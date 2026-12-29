import type { Answer, PlainMove, Question } from './answer';
import type { Level } from './search';

/** Long enough that an instant reply still reads as a move being made. */
const SHORTEST_REPLY = 500;

/** The computer player. Only the newest question gets an answer. */
export class Computer {
  private worker: Worker | null = null;
  private latest = 0;

  constructor(private onMove: (move: PlainMove) => void, private onError: () => void) {}

  think(level: Level, moves: PlainMove[]): void {
    const id = ++this.latest;
    const asked = performance.now();
    this.worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const wait = Math.max(0, SHORTEST_REPLY - (performance.now() - asked));
      setTimeout(() => {
        if (data.id === this.latest) this.onMove(data.move);
      }, wait);
    };
    this.worker.onerror = () => {
      this.stop();
      this.onError();
    };
    const plain = moves.map(({ from, to, promotion }) => ({ from, to, promotion }));
    this.worker.postMessage({ id, level, moves: plain } satisfies Question);
  }

  /** Drops the current question. */
  stop(): void {
    this.latest++;
    this.worker?.terminate();
    this.worker = null;
  }
}
