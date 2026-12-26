import tokens, { themeIds, themeKeyOf } from "@zevaui/tokens";
import { describe, expect, it } from "vitest";
import { linearSrgbToOklch } from "../src/color/oklch.js";
import { type Oklch, parseColor } from "../src/color/parse.js";
import { contract } from "../src/contract.js";
import { proposeTheme, validateTheme } from "../src/index.js";
import { themeSeeds } from "../src/theme-seeds.js";

const oklch = (color: string): Oklch => {
  const parsed = parseColor(color);
  if (!parsed) throw new Error(`unparseable: ${color}`);
  return linearSrgbToOklch(parsed);
};

const YELLOW = "#ffff00";
const BLUE = "#2563eb";

// Coarse walk of the whole sRGB cube plus the ADR's named edge cases.
const steps = ["00", "40", "80", "c0", "ff"];
const brands = [
  ...steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`))),
  "oklch(0.7 0.37 150)",
];

describe("proposeTheme / output contract", () => {
  it.each(themeIds)("emits every color token and nothing else for %s", (id) => {
    const { theme } = proposeTheme({ id, brandColor: BLUE });
    expect(theme.id).toBe(id);
    expect(Object.keys(theme.colors).sort()).toEqual([...contract.tokenTypes.color].sort());
  });

  it.each(themeIds)("passes validateTheme for every brand color, in %s", (id) => {
    const failing = brands.filter((brandColor) => {
      const { theme, validation } = proposeTheme({ id, brandColor });
      expect(validation).toEqual(validateTheme(theme));
      return !validation.pass;
    });
    expect(failing).toEqual([]);
  });

  it("returns the same proposal for the same input", () => {
    const input = { id: "light", brandColor: YELLOW } as const;
    expect(proposeTheme(input)).toEqual(proposeTheme(input));
  });
});

describe("proposeTheme / the brand color", () => {
  it.each(themeIds)("reaches the accent and the focus ring intact, in %s", (id) => {
    const changed = brands.filter((brandColor) => {
      const { colors } = proposeTheme({ id, brandColor }).theme;
      return (
        colors["color-accent-default"] !== brandColor || colors["color-focus-ring"] !== brandColor
      );
    });
    expect(changed).toEqual([]);
  });

  it("keeps its hue when the link has to darken, and says what moved", () => {
    const { theme, adjustments } = proposeTheme({ id: "light", brandColor: YELLOW });
    const link = theme.colors["color-text-link"] as string;

    expect(oklch(link).h).toBeCloseTo(oklch(YELLOW).h, 0);
    expect(oklch(link).l).toBeLessThan(oklch(YELLOW).l);
    expect(adjustments).toContainEqual({
      token: "color-text-link",
      from: YELLOW,
      to: link,
      reason: expect.stringContaining("4.5"),
    });
  });

  it("is used as the link unchanged when it already clears the floor", () => {
    const { theme, adjustments } = proposeTheme({ id: "light", brandColor: BLUE });
    expect(theme.colors["color-text-link"]).toBe(BLUE);
    expect(adjustments.map((a) => a.token)).not.toContain("color-text-link");
  });

  it.each(["#000000", "#808080", "#ffffff"])("leaves the neutrals gray for %s", (brandColor) => {
    const { colors } = proposeTheme({ id: "light", brandColor }).theme;
    expect(oklch(colors["color-text-default"] as string).c).toBe(0);
    expect(oklch(colors["color-bg-muted"] as string).c).toBe(0);
  });

  it.each(["#000000", "#ffffff"])("still gets a distinct hover color at the extreme %s", (b) => {
    for (const id of themeIds) {
      const { colors } = proposeTheme({ id, brandColor: b }).theme;
      const strong = oklch(colors["color-accent-strong"] as string).l;
      expect(Math.abs(strong - oklch(b).l)).toBeGreaterThan(0.03);
    }
  });
});

describe("proposeTheme / warnings", () => {
  it("warns that inverse text is unreadable on a yellow accent, though the theme passes", () => {
    const { validation, warnings } = proposeTheme({ id: "light", brandColor: YELLOW });
    expect(validation.pass).toBe(true);
    expect(warnings).toContainEqual(expect.stringContaining("color-text-inverse"));
    expect(warnings).toContainEqual(expect.stringContaining("color-focus-ring"));
  });

  it.each(themeIds)("has nothing to warn about for the shipped %s accent", (id) => {
    const brandColor = tokens[themeKeyOf[id]]["color-accent-default"];
    expect(proposeTheme({ id, brandColor }).warnings).toEqual([]);
  });

  it("throws the warnings instead of returning them under strict", () => {
    expect(() => proposeTheme({ id: "light", brandColor: YELLOW, strict: true })).toThrow(
      /color-text-inverse/,
    );
    expect(proposeTheme({ id: "light", brandColor: BLUE, strict: true }).warnings).toEqual([]);
  });
});

describe("proposeTheme / invalid input", () => {
  it.each(["red", "", "rgb(0,0,0)"])("rejects the unparseable color %j", (brandColor) => {
    expect(() => proposeTheme({ id: "light", brandColor })).toThrow(/brandColor/);
  });

  it("rejects an unknown theme id instead of assuming a floor", () => {
    expect(() => proposeTheme({ id: "solarized" as "light", brandColor: BLUE })).toThrow(
      /solarized/,
    );
  });
});

// The seeds restate lightness and chroma that @zevaui/tokens owns, because this
// package cannot depend on it at runtime. This is what stops the copy drifting.
describe("theme seeds", () => {
  it.each(themeIds)("match the shipped %s palette", (id) => {
    const shipped = tokens[themeKeyOf[id]];
    for (const [token, seed] of Object.entries(themeSeeds[id])) {
      const [l, c, h] = (shipped[token as keyof typeof shipped].match(/[\d.]+/g) ?? []).map(Number);
      expect({ token, l: seed.l, c: seed.c }).toEqual({ token, l, c });
      if (seed.hue !== "brand") expect({ token, h: seed.hue }).toEqual({ token, h });
    }
  });
});

// Backgrounds are placed first and foregrounds solved against them. A token
// declared in both roles would need an ordering this algorithm does not have.
it("no token is both a foreground and a background in the contract", () => {
  const pairs = [...contract.contrastPairs, ...contract.nonTextContrastPairs];
  const backgrounds = new Set(pairs.map((p) => p.background));
  expect(pairs.filter((p) => backgrounds.has(p.foreground))).toEqual([]);
});
