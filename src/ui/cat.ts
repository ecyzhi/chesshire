/** The Cheshire Cat. Everything but the grin fades while the computer thinks. */
const GRIN = `
  <g class="grin">
    <path d="M22 60c18 9 38 9 56 0-1 17-13 26-28 26S23 77 22 60z"/>
    <path class="teeth" d="M36 65v17M50 66.5v19M64 65v17"/>
  </g>`;

export const CAT = `
  <svg class="cat" viewBox="0 0 100 100" aria-hidden="true">
    <g class="face">
      <path class="fur" d="M14 12l22 13q14-4 28 0l22-13 1 30c7 10 7 22 2 32-7 13-22 20-39 20S18 87 11 74c-5-10-5-22 2-32z"/>
      <path class="stripes" d="M50 25v13M39 27l3 10M61 27l-3 10M9 56h9M91 56h-9"/>
      <ellipse class="eye" cx="33" cy="47" rx="8" ry="7"/><ellipse class="eye" cx="67" cy="47" rx="8" ry="7"/>
      <path class="pupils" d="M33 42v10M67 42v10"/>
    </g>${GRIN}
  </svg>`;

/** What a captured piece leaves behind for a moment. */
export const GRIN_ONLY = `<svg class="cat" viewBox="0 0 100 100" aria-hidden="true">${GRIN}</svg>`;
