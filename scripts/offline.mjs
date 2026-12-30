// Writes sw.js, the service worker that lets the game open with no internet, into the build.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

const template = new URL('../src/offline/sw.js', import.meta.url);
const sha256 = (data) => createHash('sha256').update(data);

/** A Vite plugin. It lists whatever the build made, so new files work offline without any change here. */
export function offline() {
  return {
    name: 'offline',
    apply: 'build',
    writeBundle({ dir }) {
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
        .map((entry) => join(entry.parentPath, entry.name))
        .sort()
        .map((path) => {
          const name = path.slice(join(dir, sep).length).split(sep).join('/');
          return [name === 'index.html' ? './' : `./${name}`, `sha256-${sha256(readFileSync(path)).digest('base64')}`];
        });
      const list = JSON.stringify(files, null, 2);
      const source = readFileSync(template, 'utf8');
      const version = sha256(source + list).digest('hex').slice(0, 12);
      writeFileSync(join(dir, 'sw.js'), source.replace('__VERSION__', version).replace('__FILES__', () => list));
    },
  };
}
