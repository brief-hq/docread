// A picture printed in dots: each cell of the canvas is ink or ground, by an 8 by 8 ordered pattern.
const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
const hash = (x, y) => { let h = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b); h = Math.imul(h ^ Math.imul(y, 0xc2b2ae35), 0x27d4eb2f); return ((h ^ h >>> 16) >>> 0) / 2 ** 32; };

/** Draws `scene(x, y)`, which gives `[light, red]` from 0 to 1 for a cell, over faint stars. */
export function print(canvas, scene) {
  const g = canvas.getContext('2d'), { width, height } = canvas, image = g.createImageData(width, height), d = image.data;
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) {
    const spot = scene(x, y);
    const limit = (BAYER[(y & 7) * 8 + (x & 7)] + .5) / 64;
    let colour;
    if (!spot) colour = hash(x, y) > .9988 && [150, 146, 140];
    else if (spot[1] > limit) colour = [240, 48, 74];
    else if (spot[0] > limit) colour = [232, 230, 225];
    if (colour) d.set([...colour, 255], i);
  }
  g.putImageData(image, 0, 0);
}

// The lines of the sheet: top, bottom, left, right. The last one has the colour of the paper.
const LINES = [[.09, .125, .1, .66], ...[.19, .225, .26, .295].map((y, i) => [y, y + .014, .1, [.9, .86, .9, .5][i]]), [.36, .382, .1, .42],
  ...[.43, .47, .51, .55].flatMap(y => [[y, y + .014, .1, .3], [y, y + .014, .4, .55], [y, y + .014, .68, .86]]), ...[.62, .655, .69].map((y, i) => [y, y + .014, .1, [.88, .9, .64][i]])];
const SECRET = [[.795, .815, .1, .84], [.835, .855, .1, .6]];
const inside = (lines, u, v) => lines.some(([a, b, l, r]) => v > a && v < b && u > l && u < r);

// The corner at the top right is folded over. Sizes are in heights of the sheet, which is .72 wide.
const WIDE = .72, FOLD = .15;

/** A sheet of paper with a beam at `beam` (0 top, 1 bottom) that shows what is written in the colour of the paper. */
export function sheet(width, height, beam) {
  const turn = -.13, c = Math.cos(turn), s = Math.sin(turn), h = height * .84, w = h * WIDE;
  // The beam lights up as it gets to the paper, and goes out behind it.
  const power = Math.min(1, Math.max(0, 1 - Math.max(-beam, beam - 1) / .08));
  return (x, y) => {
    const a = x - width / 2, b = y - height / 2, u = (a * c + b * s) / w + .5, v = (b * c - a * s) / h + .5;
    const near = v - beam, glow = power * Math.exp(-near * near * 900);
    // How far from the right edge, and how far past the crease.
    const right = (1 - u) * WIDE, past = (FOLD - right - v) * Math.SQRT1_2;
    if (u < 0 || v < 0 || v > 1 || right < 0 || past > 0) {
      // Beside the paper the beam goes on as bright as on it, and fades evenly.
      const off = Math.max(-u, u - 1, v < FOLD ? past / WIDE : 0, 0) / .24;
      return glow > .02 && off < 1 ? [0, glow * .8 * (1 - off) ** 1.5] : null;
    }
    // The flap shows the back of the paper: bright at the crease, darker to its tip, with a shadow under it.
    const out = Math.max(right, v) - FOLD;
    if (out < 0) return past > -.005 ? [1, glow * .8] : [.98 + past * 3.6, glow * .8];
    const shade = out < .035 ? .45 + .55 * out / .035 : 1;
    const light = (.94 - .5 * u * u - .32 * v + .05 * Math.sin(v * 9 + u * 4)) * shade;
    if (inside(SECRET, u, v)) { const shown = beam > v ? Math.max(0, 1 - (beam - v) * .55) : glow; return [light, shown]; }
    return [inside(LINES, u, v) ? .05 : light, glow * .8];
  };
}
