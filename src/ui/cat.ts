import face from './art/cat.webp';
import grin from './art/grin.webp';

const GRIN = `<img class="grin" src="${grin}" alt="" />`;

/** The Cheshire Cat. Everything but the grin fades while the computer thinks. */
export const CAT = `<span class="cat"><img class="face" src="${face}" alt="" />${GRIN}</span>`;

/** What a captured piece leaves behind for a moment. */
export const GRIN_ONLY = `<span class="cat">${GRIN}</span>`;
