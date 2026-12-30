// What counts as a reference to a design token, shared by the stylesheet and
// the source-code scanners. Callers blank comments first; everything else
// about their syntax is theirs to know.
import { TOKEN_PATTERN } from "../src/report-schema.js";

// The name must be followed by `)` or `,`. Without that, a dynamic
// `var(--zui-color-${name})` would report "--zui-color-", a token nobody uses.
const TOKEN_REFERENCE = /\bvar\(\s*(--zui-[A-Za-z0-9_-]+)\s*[,)]/g;

/**
 * The distinct tokens `text` references, in order of appearance. A name the
 * registry's validator refuses is dropped: sending it would lose the report.
 *
 * @param {string} text
 * @returns {string[]}
 */
export function collectTokenRefs(text) {
  const names = Array.from(text.matchAll(TOKEN_REFERENCE), (match) => match[1]);
  return [...new Set(names)].filter((name) => TOKEN_PATTERN.test(name));
}
