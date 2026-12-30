// The stylesheet half of the token scan (ADR-0015).
//
// Strings and unquoted `url(...)` are matched only to step over them: a `/*`
// inside one opens no comment, and treating it as one would blank real
// declarations up to the next `*/`. Every alternative also accepts end of
// input, which is what keeps unclosed input linear instead of rescanned.
import { collectTokenRefs } from "./token-refs.js";

const COMMENT = /\/\*[\s\S]*?(?:\*\/|$)/;
const STRING = /"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?/;
const UNQUOTED_URL = /\burl\(\s*[^\s"')][^)]*\)?/;
const COMMENT_OR_OPAQUE = new RegExp(
  `${COMMENT.source}|${STRING.source}|${UNQUOTED_URL.source}`,
  "g",
);

/**
 * @param {string} css
 * @returns {string} same length and line count, comments blanked in place
 */
export function blankCssComments(css) {
  return css.replace(COMMENT_OR_OPAQUE, (span) =>
    span.startsWith("/*") ? span.replace(/[^\n]/g, " ") : span,
  );
}

/**
 * @param {string} css
 * @returns {string[]} the distinct design tokens the stylesheet references
 */
export function scanCss(css) {
  if (!css.includes("--zui-")) return [];
  return collectTokenRefs(blankCssComments(css));
}
