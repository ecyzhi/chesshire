import { defineConfig } from 'vite';
import { offline } from './scripts/offline.mjs';

// Relative asset paths, so the build works under https://<user>.github.io/<repo>/.
export default defineConfig({ base: './', plugins: [offline()] });
