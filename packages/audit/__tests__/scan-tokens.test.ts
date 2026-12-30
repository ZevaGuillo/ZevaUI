import { describe, expect, it } from "vitest";
import { blankCssComments, scanCss } from "../scripts/scan-css.js";
import { scanSourceTokens } from "../scripts/scan-source.js";

describe("scanCss", () => {
  it("finds every token reference once, fallbacks included", () => {
    const css = `
      .a { color: var(--zui-color-accent); padding: var( --zui-space-2 ) }
      .b { color: var(--zui-color-old, var(--zui-color-accent)); }
      .c { margin: var(
        --zui-space-4
      ); }
    `;
    expect(scanCss(css)).toEqual([
      "--zui-color-accent",
      "--zui-space-2",
      "--zui-color-old",
      "--zui-space-4",
    ]);
  });

  it("ignores references inside comments, and custom properties of other systems", () => {
    const css = `
      /* var(--zui-color-old) */
      /* spans
         var(--zui-color-older) */
      .a { color: var(/* why */ --zui-color-accent); fill: var(--brand-fill); }
    `;
    expect(scanCss(css)).toEqual(["--zui-color-accent"]);
  });

  it("keeps scanning past a comment opener that is really inside a string or a url", () => {
    const css = `
      .a { content: "/*"; color: var(--zui-color-a); }
      .b { background: url(https://cdn.test/*.png); color: var(--zui-color-b); }
      .c { background: url(data:image/svg+xml,it's); color: var(--zui-color-c); }
    `;
    expect(scanCss(css)).toEqual(["--zui-color-a", "--zui-color-b", "--zui-color-c"]);
  });

  it("does not report a declaration as a reference", () => {
    expect(scanCss(":root { --zui-color-accent: red; }")).toEqual([]);
  });

  it("keeps misspelled names but drops one the registry would refuse", () => {
    const tooLong = `--zui-${"a".repeat(65)}`;
    const css = `.a { color: var(--zui-Color_Accent); fill: var(${tooLong}); }`;
    expect(scanCss(css)).toEqual(["--zui-Color_Accent"]);
  });

  it("stays fast on input built to make it backtrack", () => {
    const started = performance.now();
    for (const piece of ["url(x", "var(", "/*", '"\\', "var(--zui-a "]) {
      scanCss(piece.repeat(Math.floor((1024 * 1024) / piece.length)));
    }
    expect(performance.now() - started).toBeLessThan(3000);
  });
});

describe("blankCssComments", () => {
  it("preserves length and line count", () => {
    const css = ".a {}\n/* one\ntwo */\n.b {}";
    const blanked = blankCssComments(css);
    expect(blanked).toHaveLength(css.length);
    expect(blanked.split("\n")).toHaveLength(4);
    expect(blanked).not.toContain("two");
  });
});

describe("scanSourceTokens", () => {
  it("finds references in strings, template literals and JSX attributes", () => {
    const source = [
      'const a = "var(--zui-color-a)";',
      "const b = css`color: var(--zui-color-b); padding: ${gap}px var(--zui-space-2);`;",
      "const c = <div className='bg-[var(--zui-color-c)]' style={{ top: \"var(--zui-color-a)\" }} />;",
    ].join("\n");
    expect(scanSourceTokens(source)).toEqual([
      "--zui-color-a",
      "--zui-color-b",
      "--zui-space-2",
      "--zui-color-c",
    ]);
  });

  it("ignores references inside line, block and JSX comments", () => {
    const source = [
      "// var(--zui-color-old)",
      "/* var(--zui-color-older) */",
      "const a = <p>{/* var(--zui-color-oldest) */}</p>;",
      'const b = "var(--zui-color-b)"; // was var(--zui-color-old)',
    ].join("\n");
    expect(scanSourceTokens(source)).toEqual(["--zui-color-b"]);
  });

  it("reports no partial name for a dynamic reference", () => {
    const source = [
      "const a = `var(--zui-${name})`;",
      "const b = `var(--zui-color-${name})`;",
      'const c = "var(--zui-color-" + name + ")";',
    ].join("\n");
    expect(scanSourceTokens(source)).toEqual([]);
  });

  // An apostrophe in JSX text reads as an opening quote, so everything after
  // it is lexed inside out and `image/*` or `https://` looks like a comment.
  it("does not lose references after an apostrophe in JSX text", () => {
    const source = [
      "const a = <p>Don't</p>;",
      "const b = <input accept='image/*' style={{ color: \"var(--zui-color-b)\" }} />;",
      "const c = <a href='https://x.test' style={{ color: 'var(--zui-color-c)' }}>x</a>;",
    ].join("\n");
    expect(scanSourceTokens(source)).toEqual(["--zui-color-b", "--zui-color-c"]);
  });
});
