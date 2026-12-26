import { type LinearRgb, type Oklch, oklchToUnclampedLinearSrgb } from "./parse.js";

// Below this chroma a color is gray and its hue is floating-point residue: the
// matrices leave about 1e-8 on pure white. Reporting that residue would let a
// gray input tint whatever is derived from its hue.
const ACHROMATIC_CHROMA = 1e-4;

/**
 * The inverse of the conversion in `parse.ts`, from the same published OKLab
 * matrices (https://bottosson.github.io/posts/oklab/). Takes linear light, which
 * is what `parseColor` returns.
 */
export function linearSrgbToOklch({ r, g, b }: LinearRgb): Oklch {
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const l = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bb = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const c = Math.hypot(a, bb);
  if (c < ACHROMATIC_CHROMA) return { l, c: 0, h: 0 };

  const degrees = (Math.atan2(bb, a) * 180) / Math.PI;
  return { l, c, h: degrees < 0 ? degrees + 360 : degrees };
}

/**
 * Spells a color the way `parseColor` reads it. Five decimals of lightness and
 * chroma, because four are not enough to keep every 8-bit sRGB color intact: over
 * a 636,056-color grid, 404 came back one step off (#ffde03 among them).
 */
export function formatOklch({ l, c, h }: Oklch): string {
  return `oklch(${round(l, 5)} ${round(c, 5)} ${round(h, 3) % 360})`;
}

// Float residue on in-gamut colors sits far below this; one 8-bit step sits above it.
const GAMUT_TOLERANCE = 1e-5;
const SEARCH_STEPS = 24;

/**
 * Lowers chroma until the color exists in sRGB, keeping lightness and hue. The
 * clamp in `parse.ts` would get there by distorting the hue instead.
 */
export function fitToSrgb(color: Oklch): Oklch {
  if (isInSrgb(color)) return color;
  let inside = 0;
  let outside = color.c;
  for (let step = 0; step < SEARCH_STEPS; step++) {
    const c = (inside + outside) / 2;
    if (isInSrgb({ ...color, c })) inside = c;
    else outside = c;
  }
  return { ...color, c: inside };
}

function isInSrgb(color: Oklch): boolean {
  return Object.values(oklchToUnclampedLinearSrgb(color)).every(
    (channel) => channel >= -GAMUT_TOLERANCE && channel <= 1 + GAMUT_TOLERANCE,
  );
}

function round(value: number, decimals: number): number {
  return Number(value.toFixed(decimals));
}
