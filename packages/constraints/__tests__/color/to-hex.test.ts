import { describe, expect, it } from "vitest";
import { toHex } from "../../src/index.js";

describe("toHex", () => {
  it.each([
    ["#2563eb", "#2563eb"],
    ["#ABC", "#aabbcc"],
    ["oklch(1 0 0)", "#ffffff"],
    ["oklch(0 0 0)", "#000000"],
    // The published OKLCH coordinates of pure red.
    ["oklch(0.62796 0.25768 29.234)", "#ff0000"],
    // Outside sRGB, so clamped. The value is what Chromium paints for it.
    ["oklch(0.7 0.37 150)", "#00d300"],
  ])("spells %s as %s", (input, expected) => {
    expect(toHex(input)).toBe(expected);
  });

  it.each(["nope", "", "rgb(0 0 0)", "#12345"])("returns undefined for %j", (input) => {
    expect(toHex(input)).toBeUndefined();
  });
});
