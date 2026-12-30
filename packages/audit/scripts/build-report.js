// Report shape and dsVersion resolution (decision #162, D8 — amends design
// #156 D5's declared-range-only value into a cascade): prefer the exact
// installed version (node_modules/@zevaui/components/package.json#version),
// fall back to the declared range (dependencies -> devDependencies ->
// peerDependencies, first hit wins) when node_modules is absent, fail
// closed (null) when neither exists. The source is DECLARED alongside the
// value — otherwise the cascade would lie by omission between an exact
// "1.2.3" and a merely-declared "^1.2.0".
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";

const DECLARED_FIELDS = ["dependencies", "devDependencies", "peerDependencies"];
const DS_PACKAGE_NAME = "@zevaui/components";

/**
 * @typedef {{ version: string, source: "installed" | "declared" }} ResolvedDsVersion
 */

/**
 * @param {{ consumerRoot: string }} options
 * @returns {ResolvedDsVersion | null} null only when neither an installed nor a declared version exists
 */
export function resolveDsVersion({ consumerRoot }) {
  const installedPackageJsonPath = path.join(
    consumerRoot,
    "node_modules",
    "@zevaui",
    "components",
    "package.json",
  );
  if (existsSync(installedPackageJsonPath)) {
    try {
      const installed = JSON.parse(readFileSync(installedPackageJsonPath, "utf8"));
      if (typeof installed.version === "string" && installed.version.length > 0) {
        return { version: installed.version, source: "installed" };
      }
    } catch {
      // Corrupt/unreadable is not proof of "not installed" — fall through.
    }
  }

  const consumerPackageJsonPath = path.join(consumerRoot, "package.json");
  if (existsSync(consumerPackageJsonPath)) {
    let consumerPackageJson;
    try {
      consumerPackageJson = JSON.parse(readFileSync(consumerPackageJsonPath, "utf8"));
    } catch (error) {
      // Not the same call as the installed branch above. There, falling
      // through is honest: an unreadable node_modules copy is not proof the
      // package is absent, and the declared range is still to come. Here
      // there is no successor, so falling through would return null and the
      // caller would report "not installed and not declared" — a specific
      // claim about the consumer's manifest that this code just failed to
      // read. Naming the unreadable file is the only truthful answer.
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`${consumerPackageJsonPath} is not valid JSON: ${reason}`);
    }
    for (const field of DECLARED_FIELDS) {
      const declared = consumerPackageJson[field]?.[DS_PACKAGE_NAME];
      if (typeof declared === "string" && declared.length > 0) {
        return { version: declared, source: "declared" };
      }
    }
  }

  return null;
}

// RF-AR04, D7: reads the SAME node_modules path resolveDsVersion's
// "installed" branch reads — zero network. `null` = unknown (absent or
// unreadable, caller must omit the key); a readable manifest returns the
// sorted intersection of `componentNames` with its deprecated names.
/**
 * @param {{ consumerRoot: string, componentNames: readonly string[] }} options
 * @returns {string[] | null}
 */
export function resolveDeprecated({ consumerRoot, componentNames }) {
  const manifestPath = path.join(
    consumerRoot,
    "node_modules",
    "@zevaui",
    "components",
    "dist",
    "components.manifest.json",
  );
  if (!existsSync(manifestPath)) return null;

  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch {
    // Corrupt is the same "unknown" outcome as absent — not a third state.
    return null;
  }

  /** @type {unknown[]} */
  const manifestComponents = Array.isArray(manifest.components) ? manifest.components : [];
  const deprecatedNames = new Set(
    manifestComponents
      .filter(
        /** @param {unknown} entry */ (entry) =>
          entry !== null &&
          typeof entry === "object" &&
          "deprecated" in entry &&
          entry.deprecated !== undefined,
      )
      .map((entry) => /** @type {{ name: string }} */ (entry).name),
  );

  return componentNames.filter((name) => deprecatedNames.has(name)).sort(byCodeUnit);
}

/**
 * Where the token manifest can be, most direct first: declared by the consumer
 * or hoisted, nested under the components package, or beside its real
 * directory, as in a pnpm workspace or store.
 *
 * @param {string} consumerRoot
 * @returns {string[]}
 */
function tokenManifestPaths(consumerRoot) {
  const scope = path.join(consumerRoot, "node_modules", "@zevaui");
  const components = path.join(scope, "components");
  const packageDirs = [
    path.join(scope, "tokens"),
    path.join(components, "node_modules", "@zevaui", "tokens"),
  ];
  try {
    packageDirs.push(path.join(realpathSync(components), "..", "tokens"));
  } catch {
    // Not installed, so there is no real directory to look beside.
  }
  return packageDirs.map((dir) => path.join(dir, "dist", "tokens.manifest.json"));
}

/**
 * The tokens a consumer references that its installed version does not have:
 * a rename, a removal or a typo (ADR-0015 P1). Reads disk only.
 *
 * `null` means "could not check". A manifest missing a list or a name
 * counts as unreadable, because comparing against part of it would accuse real
 * tokens.
 *
 * @param {{ consumerRoot: string, tokenNames: readonly string[] }} options
 * @returns {string[] | null}
 */
export function resolveUnknownTokens({ consumerRoot, tokenNames }) {
  const manifestPath = tokenManifestPaths(consumerRoot).find((candidate) => existsSync(candidate));
  if (manifestPath === undefined) return null;

  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch {
    return null;
  }
  if (!Array.isArray(manifest?.tokens) || !Array.isArray(manifest.primitives)) return null;

  /** @type {unknown[]} */
  const cssVars = [...manifest.tokens, ...manifest.primitives].map((entry) => entry?.cssVar);
  if (cssVars.length === 0 || cssVars.some((cssVar) => typeof cssVar !== "string")) return null;

  const known = new Set(cssVars);
  return tokenNames.filter((name) => !known.has(name)).sort(byCodeUnit);
}

// UTF-16 code-unit order, explicit. The default sort() happens to produce the
// same order for strings, but as an accident of coercion rather than a stated
// contract (Sonar S2871). NOT localeCompare: this array is deep-equalled
// against a committed expected report, and localeCompare without an explicit
// locale follows the runner's ICU — two honest runs could sort differently.
/** @type {(a: string, b: string) => number} */
export function byCodeUnit(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

// Exact 5-key shape (D8): no deprecation field, not even as `null` (D3).
/**
 * @typedef {object} UsageReport
 * @property {string} app
 * @property {string} dsVersion
 * @property {"installed" | "declared"} dsVersionSource
 * @property {string[]} components
 * @property {string} generatedAt
 */

/**
 * @param {object} input
 * @param {string} input.app
 * @param {import("./scan-source.js").ScannedImport[]} input.importsBySpecifier
 * @param {string} input.dsVersion
 * @param {"installed" | "declared"} input.dsVersionSource
 * @param {string} input.generatedAt
 * @returns {UsageReport}
 */
export function buildReport({ app, importsBySpecifier, dsVersion, dsVersionSource, generatedAt }) {
  const componentNames = new Set();
  for (const { specifier, names } of importsBySpecifier) {
    if (specifier !== DS_PACKAGE_NAME) continue;
    for (const name of names) componentNames.add(name);
  }

  return {
    app,
    dsVersion,
    dsVersionSource,
    components: [...componentNames].sort(byCodeUnit),
    generatedAt,
  };
}
