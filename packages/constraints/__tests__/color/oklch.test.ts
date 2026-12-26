import { describe, expect, it } from "vitest";
import { formatOklch, linearSrgbToOklch } from "../../src/color/oklch.js";
import { type LinearRgb, parseColor } from "../../src/color/parse.js";

function parsed(input: string): LinearRgb {
  const color = parseColor(input);
  if (!color) throw new Error(`expected a valid color: ${input}`);
  return color;
}

const encode = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function toHex({ r, g, b }: LinearRgb): string {
  return `#${[r, g, b]
    .map((channel) =>
      Math.round(encode(channel) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

describe("linearSrgbToOklch", () => {
  // Reference values are the published OKLCH coordinates of the sRGB primaries,
  // so this does not merely prove that two of our own matrices agree.
  it.each([
    ["#ff0000", 0.628, 0.2577, 29.23],
    ["#00ff00", 0.8664, 0.2948, 142.5],
    ["#0000ff", 0.452, 0.3132, 264.05],
    ["#ffff00", 0.968, 0.211, 109.77],
  ])("matches the reference coordinates of %s", (hex, l, c, h) => {
    const color = linearSrgbToOklch(parsed(hex));
    expect(color.l).toBeCloseTo(l, 3);
    expect(color.c).toBeCloseTo(c, 3);
    expect(color.h).toBeCloseTo(h, 1);
  });

  it.each(["#000000", "#767676", "#ffffff"])("gives %s no chroma and no hue", (hex) => {
    const color = linearSrgbToOklch(parsed(hex));
    expect(color.c).toBe(0);
    expect(color.h).toBe(0);
  });
});

describe("formatOklch", () => {
  it("rounds to a stable spelling", () => {
    expect(formatOklch({ l: 0.577000001, c: 0.244999999, h: 27.32500001 })).toBe(
      "oklch(0.577 0.245 27.325)",
    );
  });

  it("never spells a full turn, which is the same hue as zero", () => {
    expect(formatOklch({ l: 0.5, c: 0.1, h: 359.9999 })).toBe("oklch(0.5 0.1 0)");
  });

  it("keeps the exact 8-bit color through a hex -> oklch -> parse round trip", () => {
    const steps = [0, 1, 2, 5, 16, 51, 102, 128, 153, 204, 254, 255];
    const changed: string[] = [];
    for (const r of steps)
      for (const g of steps)
        for (const b of steps) {
          const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
          const result = toHex(parsed(formatOklch(linearSrgbToOklch(parsed(hex)))));
          if (result !== hex) changed.push(`${hex} -> ${result}`);
        }
    expect(changed).toEqual([]);
  });
});
