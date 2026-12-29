/**
 * Turns the Lichess opening list into src/learn/openings.txt.
 *
 *   git clone --depth 1 https://github.com/lichess-org/chess-openings /tmp/openings
 *   node scripts/build-openings.mjs /tmp/openings
 *
 * The list is in the public domain (CC0). Each line of the output is a name, a tab,
 * and the moves as pairs of squares, such as "e2e4e7e5".
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';

const folder = process.argv[2];
const lines = [];
for (const volume of 'abcde') {
  const rows = readFileSync(`${folder}/${volume}.tsv`, 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [, name, pgn] = row.split('\t');
    const chess = new Chess();
    chess.loadPgn(pgn);
    const moves = chess.history({ verbose: true });
    if (moves.some((m) => m.promotion && m.promotion !== 'q')) throw new Error(`Odd promotion in ${name}`);
    lines.push(`${name}\t${moves.map((m) => m.from + m.to).join('')}`);
  }
}
writeFileSync(new URL('../src/learn/openings.txt', import.meta.url), `${lines.join('\n')}\n`);
console.log(`${lines.length} openings`);
