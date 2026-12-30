// Compares the tokens each app references with the ones this design system has
// (ADR-0015). It runs here, not in the consumer's CI, because that workflow
// installs nothing and so has no manifest to read. The answer is about TODAY's
// design system: an app on an older version may still work, and will break when
// it upgrades.

type ManifestToken = { readonly cssVar: string };
export type TokenManifest = {
  readonly tokens: readonly ManifestToken[];
  readonly primitives: readonly ManifestToken[];
};

export function tokenNamesFromManifest(manifest: TokenManifest): Set<string> {
  return new Set([...manifest.tokens, ...manifest.primitives].map((token) => token.cssVar));
}

/** `null` in, `null` out: a report that says nothing about tokens is not clean. */
export function missingTokens(
  tokens: readonly string[] | null,
  known: ReadonlySet<string>,
): string[] | null {
  return tokens === null ? null : tokens.filter((name) => !known.has(name));
}
