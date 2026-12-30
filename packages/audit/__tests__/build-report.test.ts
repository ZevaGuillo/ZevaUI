import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildReport,
  resolveDeprecated,
  resolveDsVersion,
  resolveUnknownTokens,
} from "../scripts/build-report.js";

let tempDirs: string[] = [];

function makeConsumerRoot() {
  const dir = mkdtempSync(path.join(tmpdir(), "zevaui-audit-build-report-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
  tempDirs = [];
});

describe("buildReport", () => {
  it("returns exactly the five D8 keys, no deprecation key under any name", () => {
    const report = buildReport({
      app: "web",
      importsBySpecifier: [],
      dsVersion: "1.2.3",
      dsVersionSource: "installed",
      generatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(Object.keys(report).sort()).toEqual(
      ["app", "components", "dsVersion", "dsVersionSource", "generatedAt"].sort(),
    );
    expect(report).not.toHaveProperty("deprecatedComponentsUsed");
    expect(report.components).toEqual([]);
  });

  it("dedupes and alphabetically sorts components across multiple imports", () => {
    const report = buildReport({
      app: "web",
      importsBySpecifier: [
        { specifier: "@zevaui/components", names: ["Card", "Button"] },
        { specifier: "@zevaui/components", names: ["Button"] },
        { specifier: "@zevaui/tokens", names: ["spacingScale"] },
      ],
      dsVersion: "1.2.3",
      dsVersionSource: "installed",
      generatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(report.components).toEqual(["Button", "Card"]);
  });

  // The order is UTF-16 code-unit order, stated as a contract rather than
  // inherited from sort()'s default. It has to be byte-for-byte reproducible
  // on any runner, because the gate deep-equals this array against a committed
  // expected report — which is exactly why the comparator must NOT be
  // localeCompare: without an explicit locale that varies with the
  // environment's ICU, and two honest runs could sort differently.
  it("sorts components in deterministic code-unit order, uppercase before lowercase", () => {
    const report = buildReport({
      app: "web",
      importsBySpecifier: [
        { specifier: "@zevaui/components", names: ["iButton", "Zebra", "Alpha"] },
      ],
      dsVersion: "1.2.3",
      dsVersionSource: "installed",
      generatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(report.components).toEqual(["Alpha", "Zebra", "iButton"]);
  });
});

describe("resolveDsVersion (D8 cascade)", () => {
  it("prefers the installed node_modules version when present", () => {
    const consumerRoot = makeConsumerRoot();
    const installedDir = path.join(consumerRoot, "node_modules", "@zevaui", "components");
    mkdirSync(installedDir, { recursive: true });
    writeFileSync(path.join(installedDir, "package.json"), JSON.stringify({ version: "1.2.3" }));
    writeFileSync(
      path.join(consumerRoot, "package.json"),
      JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
    );

    expect(resolveDsVersion({ consumerRoot })).toEqual({ version: "1.2.3", source: "installed" });
  });

  it("falls back to the declared range when node_modules is absent", () => {
    const consumerRoot = makeConsumerRoot();
    writeFileSync(
      path.join(consumerRoot, "package.json"),
      JSON.stringify({ dependencies: { "@zevaui/components": "^1.2.0" } }),
    );

    expect(resolveDsVersion({ consumerRoot })).toEqual({ version: "^1.2.0", source: "declared" });
  });

  it("follows dependencies -> devDependencies -> peerDependencies precedence", () => {
    const consumerRoot = makeConsumerRoot();
    writeFileSync(
      path.join(consumerRoot, "package.json"),
      JSON.stringify({
        peerDependencies: { "@zevaui/components": "^3.0.0" },
        devDependencies: { "@zevaui/components": "^2.0.0" },
      }),
    );

    expect(resolveDsVersion({ consumerRoot })).toEqual({ version: "^2.0.0", source: "declared" });
  });

  it("fails closed when neither an installed nor a declared version exists", () => {
    const consumerRoot = makeConsumerRoot();
    writeFileSync(path.join(consumerRoot, "package.json"), JSON.stringify({ dependencies: {} }));

    expect(resolveDsVersion({ consumerRoot })).toBeNull();
  });

  // The installed branch swallows a corrupt file because "unreadable" is not
  // proof of "not installed" — there is still the declared range to try. The
  // consumer's own package.json has no such successor: swallowing it would
  // report "not declared", which is a different and false claim.
  it("names a corrupt consumer package.json instead of reporting it as not declared", () => {
    const consumerRoot = makeConsumerRoot();
    writeFileSync(path.join(consumerRoot, "package.json"), '{ "dependencies": ');

    expect(() => resolveDsVersion({ consumerRoot })).toThrowError(/not valid JSON/);
  });

  it("still prefers a readable installed version over a corrupt consumer package.json", () => {
    const consumerRoot = makeConsumerRoot();
    const installedDir = path.join(consumerRoot, "node_modules", "@zevaui", "components");
    mkdirSync(installedDir, { recursive: true });
    writeFileSync(path.join(installedDir, "package.json"), JSON.stringify({ version: "1.2.3" }));
    writeFileSync(path.join(consumerRoot, "package.json"), "{ not json");

    expect(resolveDsVersion({ consumerRoot })).toEqual({ version: "1.2.3", source: "installed" });
  });
});

// RF-AR04/D7: `null` (unknown) vs `[]` (known-none, D3 provenance honesty).
function writeInstalledManifest(
  consumerRoot: string,
  manifestComponents: Array<{ name: string; deprecated?: { since: string } }>,
) {
  const manifestDir = path.join(consumerRoot, "node_modules", "@zevaui", "components", "dist");
  mkdirSync(manifestDir, { recursive: true });
  writeFileSync(
    path.join(manifestDir, "components.manifest.json"),
    JSON.stringify({
      version: "1.0.0",
      generated: "2026-01-01T00:00:00.000Z",
      components: manifestComponents,
    }),
  );
}

describe("resolveDeprecated (RF-AR04, D7)", () => {
  it("returns null (unknown) when no installed manifest exists", () => {
    const consumerRoot = makeConsumerRoot();
    expect(resolveDeprecated({ consumerRoot, componentNames: ["Dialog"] })).toBeNull();
  });

  it("returns null (unknown) when the installed manifest is corrupt JSON", () => {
    const consumerRoot = makeConsumerRoot();
    const manifestDir = path.join(consumerRoot, "node_modules", "@zevaui", "components", "dist");
    mkdirSync(manifestDir, { recursive: true });
    writeFileSync(path.join(manifestDir, "components.manifest.json"), "{ not json");

    expect(resolveDeprecated({ consumerRoot, componentNames: ["Dialog"] })).toBeNull();
  });

  it("returns [] (known-none) when the manifest is readable but nothing used is deprecated", () => {
    const consumerRoot = makeConsumerRoot();
    writeInstalledManifest(consumerRoot, [{ name: "Button" }, { name: "Dialog" }]);

    expect(resolveDeprecated({ consumerRoot, componentNames: ["Button", "Dialog"] })).toEqual([]);
  });

  it("returns the sorted intersection of componentNames with the manifest's deprecated entries", () => {
    const consumerRoot = makeConsumerRoot();
    writeInstalledManifest(consumerRoot, [
      { name: "Button" },
      { name: "Dialog", deprecated: { since: "1.4.0" } },
      { name: "Zebra", deprecated: { since: "1.0.0" } },
      { name: "Alert", deprecated: { since: "1.0.0" } },
    ]);

    expect(
      resolveDeprecated({ consumerRoot, componentNames: ["Button", "Dialog", "Zebra", "Alert"] }),
    ).toEqual(["Alert", "Dialog", "Zebra"]);
  });
});

describe("resolveUnknownTokens (ADR-0015 P1)", () => {
  const manifest = { tokens: [{ cssVar: "--zui-a" }], primitives: [{ cssVar: "--zui-gray-50" }] };
  const tokenNames = ["--zui-gray-50", "--zui-z", "--zui-a", "--zui-b"];

  function writeTokenManifest(packageDir: string, contents: unknown) {
    mkdirSync(path.join(packageDir, "dist"), { recursive: true });
    writeFileSync(path.join(packageDir, "dist", "tokens.manifest.json"), JSON.stringify(contents));
  }

  it("returns the sorted names that are neither tokens nor primitives", () => {
    const consumerRoot = makeConsumerRoot();
    writeTokenManifest(path.join(consumerRoot, "node_modules", "@zevaui", "tokens"), manifest);
    expect(resolveUnknownTokens({ consumerRoot, tokenNames })).toEqual(["--zui-b", "--zui-z"]);
    expect(resolveUnknownTokens({ consumerRoot, tokenNames: ["--zui-a"] })).toEqual([]);
  });

  it("finds the manifest nested under the components package", () => {
    const consumerRoot = makeConsumerRoot();
    const components = path.join(consumerRoot, "node_modules", "@zevaui", "components");
    writeTokenManifest(path.join(components, "node_modules", "@zevaui", "tokens"), manifest);
    expect(resolveUnknownTokens({ consumerRoot, tokenNames })).toEqual(["--zui-b", "--zui-z"]);
  });

  // pnpm links a transitive dependency next to the package's REAL directory,
  // never under the link the consumer sees.
  it("finds the manifest beside the components package in a pnpm store", () => {
    const consumerRoot = makeConsumerRoot();
    const scope = path.join(consumerRoot, "store", "node_modules", "@zevaui");
    mkdirSync(path.join(scope, "components"), { recursive: true });
    writeTokenManifest(path.join(scope, "tokens"), manifest);
    mkdirSync(path.join(consumerRoot, "node_modules", "@zevaui"), { recursive: true });
    // "junction" needs no elevation on Windows and is ignored elsewhere.
    symlinkSync(
      path.join(scope, "components"),
      path.join(consumerRoot, "node_modules", "@zevaui", "components"),
      "junction",
    );
    expect(resolveUnknownTokens({ consumerRoot, tokenNames })).toEqual(["--zui-b", "--zui-z"]);
  });

  // Without both lists and every name, a real token would be called unknown.
  it("returns null when the manifest is absent or not the shape it should be", () => {
    expect(resolveUnknownTokens({ consumerRoot: makeConsumerRoot(), tokenNames })).toBeNull();
    for (const contents of [
      null,
      {},
      { tokens: manifest.tokens },
      { tokens: 1, primitives: 2 },
      { tokens: [], primitives: [] },
      { ...manifest, tokens: [{ name: "a" }] },
      { ...manifest, tokens: [null] },
    ]) {
      const consumerRoot = makeConsumerRoot();
      writeTokenManifest(path.join(consumerRoot, "node_modules", "@zevaui", "tokens"), contents);
      expect(resolveUnknownTokens({ consumerRoot, tokenNames })).toBeNull();
    }
  });
});
