import { type ProposableThemeId, proposeTheme, type Theme, toHex } from "@zevaui/constraints";
import { themeIds } from "@zevaui/tokens";

export type ImportedTheme = {
  readonly themeId: ProposableThemeId;
  readonly brandColor: string;
  /** Only the colors that differ from what the brand color derives. */
  readonly edits: Theme["colors"];
  readonly missing: readonly string[];
  readonly ignored: readonly string[];
};

/** Writes the input shape of the MCP `validate_theme` tool. */
export function exportTheme({ id, colors }: Theme): string {
  return JSON.stringify({ theme: id, colors }, null, 2);
}

/**
 * Reads `{theme, colors}`, a bare `{id, colors}`, or the whole output of the MCP
 * `propose_theme` tool, which nests that theme under `theme`.
 *
 * Throws with a message for the person who pasted the text.
 */
export function importTheme(text: string, currentBrand: string): ImportedTheme {
  const { id, colors } = readShape(parse(text));

  const themeId = themeIds.find((known) => known === id);
  if (themeId === undefined) {
    throw new Error(`Unknown base theme. Use one of: ${themeIds.join(", ")}.`);
  }

  const accent = colors["color-accent-default"];
  const brandColor = isColor(accent) ? accent : currentBrand;
  const proposed = proposeTheme({ id: themeId, brandColor }).theme.colors;

  const edits: Record<string, string> = {};
  const missing: string[] = [];
  const unreadable: string[] = [];
  for (const [token, derived] of Object.entries(proposed)) {
    const color = colors[token];
    if (color === undefined) missing.push(token);
    else if (!isColor(color)) unreadable.push(token);
    else if (color !== derived) edits[token] = color;
  }
  if (unreadable.length > 0) {
    throw new Error(`Not a hex or oklch(L C H) color: ${unreadable.join(", ")}.`);
  }

  const ignored = Object.keys(colors).filter((token) => !Object.hasOwn(proposed, token));
  return { themeId, brandColor, edits, missing, ignored };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("This is not valid JSON.");
  }
}

function readShape(value: unknown): { id: unknown; colors: Record<string, unknown> } {
  if (isRecord(value)) {
    const source = isRecord(value.theme) ? value.theme : value;
    if (isRecord(source.colors)) return { id: source.theme ?? source.id, colors: source.colors };
  }
  throw new Error('Expected an object with "theme" and "colors".');
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isColor = (value: unknown): value is string =>
  typeof value === "string" && toHex(value) !== undefined;
