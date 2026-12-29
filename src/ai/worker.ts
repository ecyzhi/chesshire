/** Runs the AI off the main thread, so that the page stays responsive. */
import { answer } from './answer';
import type { Question } from './answer';

self.addEventListener('message', (e: MessageEvent<Question>) => self.postMessage(answer(e.data)));
