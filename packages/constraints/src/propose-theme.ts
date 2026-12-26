import { contrastRatio } from "./color/contrast.js";
import { relativeLuminance } from "./color/luminance.js";
import { fitToSrgb, formatOklch, linearSrgbToOklch } from "./color/oklch.js";
import { type Oklch, parseColor, roundTo8Bit } from "./color/parse.js";
import { contract, minContrastRatioFor } from "./contract.js";
import { type ProposableThemeId, type Seed, themeSeeds } from "./theme-seeds.js";
import { type Theme, type ValidationResult, validateTheme } from "./validate-theme.js";

export type ProposeThemeInput = {
  readonly id: ProposableThemeId;
  /** Hex or `oklch(L C H)`, the notations `validateTheme` reads. */
  readonly brandColor: string;
  /** Throw when the proposal would carry warnings, instead of returning them. */
  readonly strict?: boolean;
};

/** A token whose starting color missed a contrast floor and had to move. */
export type Adjustment = {
  readonly token: string;
  readonly from: string;
  readonly to: string;
  readonly reason: string;
};

export type ThemeProposal = {
  readonly theme: Theme;
  readonly validation: ValidationResult;
  readonly adjustments: readonly Adjustment[];
  readonly warnings: readonly string[];
};

type Floor = { readonly background: string; readonly minRatio: number };

const SEARCH_STEPS = 24;

// How far the hover/pressed accent sits from the accent, as in the shipped themes.
const STRONG_OFFSET: Readonly<Record<ProposableThemeId, number>> = {
  light: -0.06,
  dark: 0.085,
  "high-contrast": -0.045,
};

/**
 * Derives a full color theme from one brand color.
 *
 * The brand color is used exactly as given for the accent and the focus ring.
 * Everything else starts from the shipped palette's lightness, tinted with the
 * brand's hue, and moves in lightness only as far as the contrast contract
 * requires. Chroma drops when sRGB cannot hold it; hue never moves.
 */
export function proposeTheme({ id, brandColor, strict = false }: ProposeThemeInput): ThemeProposal {
  if (!Object.hasOwn(themeSeeds, id)) {
    throw new RangeError(
      `Unknown theme id "${id}". Valid ids: ${Object.keys(themeSeeds).join(", ")}.`,
    );
  }
  const parsedBrand = parseColor(brandColor);
  if (parsedBrand === undefined) {
    throw new TypeError(`brandColor "${brandColor}" is not a hex or oklch(L C H) color.`);
  }
  const brand = linearSrgbToOklch(parsedBrand);

  const starts = new Map<string, Oklch>(
    Object.entries(themeSeeds[id]).map(([token, seed]) => [token, tint(seed, brand)]),
  );
  starts.set("color-accent-strong", strongAccent(id, brand));
  starts.set("color-text-link", brand);

  const colors: Record<string, string> = {
    "color-accent-default": brandColor,
    "color-focus-ring": brandColor,
    "color-text-link": brandColor,
  };
  for (const [token, start] of starts) colors[token] ??= formatOklch(fitToSrgb(start));

  // Every background is already in place, and no contract token plays both
  // roles, so each foreground can be solved against its final backgrounds.
  const adjustments: Adjustment[] = [];
  for (const [token, floors] of floorsByForeground(id)) {
    const from = colors[token];
    const start = starts.get(token);
    if (from === undefined || start === undefined || clears(from, floors, colors)) continue;
    const to = solveLightness(start, floors, colors);
    colors[token] = to;
    adjustments.push({ token, from, to, reason: describeFloors(floors) });
  }

  const theme: Theme = { id, colors };
  const validation = validateTheme(theme);
  const warnings = [
    ...validation.violations.map((violation) => violation.message),
    ...uncoveredPairWarnings(theme),
  ];
  if (strict && warnings.length > 0) {
    throw new RangeError(`brandColor "${brandColor}" cannot be used as is: ${warnings.join(" ")}`);
  }
  return { theme, validation, adjustments, warnings };
}

// A muted brand never gains chroma: a gray brand yields a gray theme.
function tint(seed: Seed, brand: Oklch): Oklch {
  if (seed.hue !== "brand") return { l: seed.l, c: seed.c, h: seed.hue };
  return { l: seed.l, c: Math.min(seed.c, brand.c), h: brand.h };
}

// Near black or white there is no room left in the usual direction, and a hover
// color equal to the resting one would be no hover at all.
function strongAccent(id: ProposableThemeId, brand: Oklch): Oklch {
  const offset = STRONG_OFFSET[id];
  const l = brand.l + offset;
  return { ...brand, l: l < 0 || l > 1 ? brand.l - offset : l };
}

function floorsByForeground(id: ProposableThemeId): Map<string, Floor[]> {
  const floors = new Map<string, Floor[]>();
  const add = (pairs: typeof contract.contrastPairs, minRatio: number) => {
    for (const { foreground, background } of pairs) {
      floors.set(foreground, [...(floors.get(foreground) ?? []), { background, minRatio }]);
    }
  };
  add(contract.contrastPairs, minContrastRatioFor(id));
  add(contract.nonTextContrastPairs, contract.nonTextMinContrastRatio);
  return floors;
}

/**
 * Finds the lightness nearest to `start` that clears every floor. Candidates are
 * judged in their final spelling and as a screen shows them, so rounding cannot
 * undo a pass.
 */
function solveLightness(
  start: Oklch,
  floors: readonly Floor[],
  colors: Readonly<Record<string, string>>,
): string {
  const at = (l: number) => formatOklch(fitToSrgb({ ...start, l }));
  // Black and white bracket every possible answer. Whichever of them clears the
  // floors is the direction to search in.
  let passing = clears(at(0), floors, colors) ? 0 : 1;
  let failing = start.l;
  for (let step = 0; step < SEARCH_STEPS; step++) {
    const l = (passing + failing) / 2;
    if (clears(at(l), floors, colors)) passing = l;
    else failing = l;
  }
  return at(passing);
}

function clears(
  color: string,
  floors: readonly Floor[],
  colors: Readonly<Record<string, string>>,
): boolean {
  return floors.every(({ background, minRatio }) => ratio(color, colors[background]) >= minRatio);
}

function describeFloors(floors: readonly Floor[]): string {
  const list = floors.map(
    ({ background, minRatio }) => `${minRatio.toFixed(1)}:1 on ${background}`,
  );
  return `Lightness moved to clear ${list.join(", ")}.`;
}

/**
 * Low-contrast pairs that `validateTheme` does not check.
 *
 * The contract leaves the accent and the focus ring out of its pairs so a brand
 * color can reach them intact. Components still put inverse text on the accent
 * and draw the ring on the page, so a passing theme can hold an unreadable
 * button. A missing or unreadable color is left for `validateTheme` to report.
 */
export function uncoveredPairWarnings({ id, colors }: Theme): readonly string[] {
  const nonText = contract.nonTextMinContrastRatio;
  const checks = [
    ["color-text-inverse", "color-accent-default", minContrastRatioFor(id)],
    ["color-text-inverse", "color-accent-strong", minContrastRatioFor(id)],
    ["color-focus-ring", "color-bg-canvas", nonText],
    ["color-focus-ring", "color-bg-surface", nonText],
  ] as const;
  return checks.flatMap(([foreground, background, minRatio]) => {
    const actual = ratio(colors[foreground], colors[background]);
    if (actual === 0 || actual >= minRatio) return [];
    return [
      `"${foreground}" on "${background}" is ${actual.toFixed(2)}, below ${minRatio.toFixed(1)}. ` +
        "The contrast contract does not cover this pair, so validateTheme does not report it.",
    ];
  });
}

/**
 * The lower of the exact ratio and the one left after 8-bit rounding. A search
 * that stops right on a floor would otherwise land under it on screen: a 4.5 link
 * measured 4.49 in the browser.
 */
function ratio(a: string | undefined, b: string | undefined): number {
  const [first, second] = [parseColor(a ?? ""), parseColor(b ?? "")];
  // Below any real ratio, so an unreadable color can never count as clearing one.
  if (first === undefined || second === undefined) return 0;
  return Math.min(
    contrastRatio(relativeLuminance(first), relativeLuminance(second)),
    contrastRatio(relativeLuminance(roundTo8Bit(first)), relativeLuminance(roundTo8Bit(second))),
  );
}
