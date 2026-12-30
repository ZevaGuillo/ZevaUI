import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isCrash, runNode } from "@zevaui/config/gate-harness";
import { afterEach, describe, expect, it } from "vitest";
import { validateReport } from "../src/report-schema.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const entryScriptPath = path.join(scriptDir, "..", "scripts", "audit-usage.js");

let tempDirs: string[] = [];

function makeWorkspace(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "zevaui-audit-usage-"));
  tempDirs.push(dir);
  return dir;
}

function runEntry(workspaceRoot: string, extraEnv: Record<string, string>) {
  return runNode({
    args: [entryScriptPath],
    cwd: workspaceRoot,
    env: { ...process.env, GITHUB_WORKSPACE: workspaceRoot, ...extraEnv },
  });
}

afterEach(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
  tempDirs = [];
});

describe("audit-usage.js entry", () => {
  it("(a) exits 1 when @zevaui/components is not a dependency at all", () => {
    const workspaceRoot = makeWorkspace();
    writeFileSync(path.join(workspaceRoot, "package.json"), JSON.stringify({ dependencies: {} }));

    const result = runEntry(workspaceRoot, { AUDIT_APP: "web" });

    expect(isCrash(result)).toBe(false);
    expect(result.status).toBe(1);
  });

  it("(b) exits 1 with a containment error when working-directory resolves outside GITHUB_WORKSPACE", () => {
    const workspaceRoot = makeWorkspace();
    writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
    );

    const result = runEntry(workspaceRoot, {
      AUDIT_APP: "web",
      AUDIT_WORKING_DIRECTORY: "../..",
    });

    expect(isCrash(result)).toBe(false);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/outside/i);
  });

  // GITHUB_REPOSITORY is set explicitly because GitHub Actions ALWAYS sets it,
  // and that is the only environment this guard exists for. Without it the test
  // passes on a developer machine for the wrong reason — the fallback is simply
  // unavailable — while in CI the fallback resolves, the guard never fires, and
  // a subdirectory's report gets labelled with the whole repository's name.
  // Which is the exact outcome D3 exists to refuse.
  it('(c) exits 1 (D3 fail-closed) when working-directory != "." and no app is given', () => {
    const workspaceRoot = makeWorkspace();
    mkdirSync(path.join(workspaceRoot, "app"), { recursive: true });
    writeFileSync(
      path.join(workspaceRoot, "app", "package.json"),
      JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
    );

    const result = runEntry(workspaceRoot, {
      AUDIT_WORKING_DIRECTORY: "app",
      GITHUB_REPOSITORY: "acme/web",
    });

    expect(isCrash(result)).toBe(false);
    expect(result.status).toBe(1);
  });

  it("(d) two invocations with distinct app/working-directory produce distinct `app` values", () => {
    const workspaceRoot = makeWorkspace();
    for (const app of ["web", "admin"]) {
      const appDir = path.join(workspaceRoot, app);
      mkdirSync(appDir, { recursive: true });
      writeFileSync(
        path.join(appDir, "package.json"),
        JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
      );
    }

    const webResult = runEntry(workspaceRoot, { AUDIT_APP: "web", AUDIT_WORKING_DIRECTORY: "web" });
    const adminResult = runEntry(workspaceRoot, {
      AUDIT_APP: "admin",
      AUDIT_WORKING_DIRECTORY: "admin",
    });

    expect(isCrash(webResult)).toBe(false);
    expect(isCrash(adminResult)).toBe(false);
    expect(webResult.status).toBe(0);
    expect(adminResult.status).toBe(0);

    const webReport = JSON.parse(webResult.stdout);
    const adminReport = JSON.parse(adminResult.stdout);
    expect(webReport.app).toBe("web");
    expect(adminReport.app).toBe("admin");
    expect(webReport.app).not.toBe(adminReport.app);
  });

  it("(e) reports a corrupt consumer package.json through fail(), not as a raw crash", () => {
    const workspaceRoot = makeWorkspace();
    writeFileSync(path.join(workspaceRoot, "package.json"), '{ "dependencies": ');

    const result = runEntry(workspaceRoot, { AUDIT_APP: "web" });

    expect(isCrash(result)).toBe(false);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("[audit-usage] FAIL:");
    // A raw stack trace means the deliberate failure path was bypassed.
    expect(result.stderr).not.toMatch(/^\s+at /m);
  });

  // The other side of (c): the fallback still has to WORK when the caller
  // legitimately did not name an app and is scanning the whole repository.
  it("(f) falls back to GITHUB_REPOSITORY when no app is given and the scan is repo-wide", () => {
    const workspaceRoot = makeWorkspace();
    writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
    );

    const result = runEntry(workspaceRoot, { GITHUB_REPOSITORY: "acme/web" });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).app).toBe("acme/web");
  });

  // GitHub Actions passes an omitted `workflow_call` input through as an EMPTY
  // STRING, never as an unset variable. `??` does not fall back on "", so an
  // empty AUDIT_APP would resolve to "" and be reported as a missing identity
  // even when GITHUB_REPOSITORY is perfectly available.
  it("(g) treats an empty AUDIT_APP as absent, not as an identity", () => {
    const workspaceRoot = makeWorkspace();
    writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
    );

    const result = runEntry(workspaceRoot, {
      AUDIT_APP: "",
      GITHUB_REPOSITORY: "acme/web",
    });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).app).toBe("acme/web");
  });

  // And the dangerous half: treating blank as absent must NOT let the fallback
  // satisfy D3. An empty app is still "no app was provided".
  it('(h) still fails closed when AUDIT_APP is empty and working-directory is not "."', () => {
    const workspaceRoot = makeWorkspace();
    mkdirSync(path.join(workspaceRoot, "app"), { recursive: true });
    writeFileSync(
      path.join(workspaceRoot, "app", "package.json"),
      JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
    );

    const result = runEntry(workspaceRoot, {
      AUDIT_APP: "",
      AUDIT_WORKING_DIRECTORY: "app",
      GITHUB_REPOSITORY: "acme/web",
    });

    expect(isCrash(result)).toBe(false);
    expect(result.status).toBe(1);
  });

  it('(i) treats an empty AUDIT_WORKING_DIRECTORY as "."', () => {
    const workspaceRoot = makeWorkspace();
    writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
    );

    const result = runEntry(workspaceRoot, {
      AUDIT_APP: "web",
      AUDIT_WORKING_DIRECTORY: "",
      GITHUB_REPOSITORY: "acme/web",
    });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).app).toBe("web");
  });
});

// RF-AR04/RF-AR05, D7: the wiring lives in audit-usage.js's main(), between
// buildReport (unchanged, still exactly 5 keys) and stdout — proving the
// end-to-end additive flow through the REAL entry point, not just the pure
// helpers in build-report.js. The "[] known-none" case is already proven at
// the unit level in build-report.test.ts's resolveDeprecated suite.
function writeConsumerImportingButtonAndDialog(workspaceRoot: string) {
  writeFileSync(
    path.join(workspaceRoot, "package.json"),
    JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
  );
  mkdirSync(path.join(workspaceRoot, "src"), { recursive: true });
  writeFileSync(
    path.join(workspaceRoot, "src", "a.tsx"),
    'import { Button, Dialog } from "@zevaui/components";\n',
  );
}

describe("deprecatedComponents wiring (RF-AR04, RF-AR05)", () => {
  // RF-AR05 scenario "v1 consumer keeps passing": with no installed manifest
  // to read, the key must be absent, not null. `tokens` needs no manifest, so
  // it is always there (ADR-0015).
  it("omits deprecatedComponents entirely when no installed manifest exists", () => {
    const workspaceRoot = makeWorkspace();
    writeConsumerImportingButtonAndDialog(workspaceRoot);

    const result = runEntry(workspaceRoot, { AUDIT_APP: "web" });

    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout);
    expect(Object.keys(report).sort()).toEqual(
      ["app", "components", "dsVersion", "dsVersionSource", "generatedAt", "tokens"].sort(),
    );
    expect(report).not.toHaveProperty("deprecatedComponents");
  });

  it("adds deprecatedComponents when the installed manifest marks a used component deprecated", () => {
    const workspaceRoot = makeWorkspace();
    writeConsumerImportingButtonAndDialog(workspaceRoot);
    const manifestDir = path.join(workspaceRoot, "node_modules", "@zevaui", "components", "dist");
    mkdirSync(manifestDir, { recursive: true });
    writeFileSync(
      path.join(manifestDir, "components.manifest.json"),
      JSON.stringify({
        components: [{ name: "Button" }, { name: "Dialog", deprecated: { since: "1.4.0" } }],
      }),
    );

    const result = runEntry(workspaceRoot, { AUDIT_APP: "web" });

    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout);
    expect(Object.keys(report)).toEqual([
      "app",
      "dsVersion",
      "dsVersionSource",
      "components",
      "generatedAt",
      "deprecatedComponents",
      "tokens",
    ]);
    expect(report.deprecatedComponents).toEqual(["Dialog"]);
  });
});

describe("tokens wiring (ADR-0015)", () => {
  function auditStylesheet(css: string, manifest?: string) {
    const workspaceRoot = makeWorkspace();
    writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({ dependencies: { "@zevaui/components": "^1.0.0" } }),
    );
    writeFileSync(path.join(workspaceRoot, "a.css"), css);
    if (manifest !== undefined) {
      const dist = path.join(workspaceRoot, "node_modules", "@zevaui", "tokens", "dist");
      mkdirSync(dist, { recursive: true });
      writeFileSync(path.join(dist, "tokens.manifest.json"), manifest);
    }
    const summaryPath = path.join(workspaceRoot, "summary.md");
    const result = runEntry(workspaceRoot, { AUDIT_APP: "web", GITHUB_STEP_SUMMARY: summaryPath });
    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout);
    expect(validateReport(report)).toEqual({ valid: true });
    return { report, stderr: result.stderr, summary: readFileSync(summaryPath, "utf8") };
  }

  it("reports the tokens in a stable order, and an empty list when there are none", () => {
    const { report } = auditStylesheet("a { top: var(--zui-b); left: var(--zui-a) }");
    expect(report.tokens).toEqual(["--zui-a", "--zui-b"]);
    expect(auditStylesheet("a { top: 0 }").report.tokens).toEqual([]);
  });

  it("names the tokens the installed version lacks, in the summary and not in the report", () => {
    const { report, summary } = auditStylesheet(
      "a { top: var(--zui-gone); left: var(--zui-a); color: var(--zui-gray-50) }",
      JSON.stringify({
        tokens: [{ cssVar: "--zui-a" }],
        primitives: [{ cssVar: "--zui-gray-50" }],
      }),
    );
    expect(summary).toContain("| unknown tokens | --zui-gone |");
    expect(report).not.toHaveProperty("unknownTokens");
  });

  it("says the tokens were not checked when there is no manifest, or it is corrupt", () => {
    for (const manifest of [undefined, "{ not json"]) {
      const { summary } = auditStylesheet("a { top: var(--zui-a) }", manifest);
      expect(summary).toContain("| unknown tokens | _not checked_ |");
    }
  });

  // The registry refuses a longer list, and with it the whole report.
  it("omits the field, out loud, above the registry's limit", () => {
    const css = Array.from({ length: 501 }, (_, i) => `a { top: var(--zui-t${i}) }`).join("\n");
    const { report, stderr, summary } = auditStylesheet(css);
    expect(report).not.toHaveProperty("tokens");
    expect(stderr).toContain("501");
    expect(summary).toContain("| tokens | 501 (over the limit of 500, not reported) |");
  });
});

describe("step summary rendering", () => {
  // dsVersion comes from the CONSUMER's package.json and app from a workflow
  // input: both are arbitrary text this repo does not control. Unescaped,
  // a `|` or newline in either corrupts the table and can fabricate a row.
  it("escapes pipes and newlines so a hostile dsVersion cannot forge a table row", () => {
    const workspaceRoot = makeWorkspace();
    mkdirSync(path.join(workspaceRoot, "src"), { recursive: true });
    writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({
        dependencies: { "@zevaui/components": "1.0.0 | INJECTED |\n| fake | row |" },
      }),
    );
    writeFileSync(
      path.join(workspaceRoot, "src", "a.tsx"),
      'import { Button } from "@zevaui/components";\n',
    );
    const summaryPath = path.join(workspaceRoot, "summary.md");
    writeFileSync(summaryPath, "");

    const result = runEntry(workspaceRoot, {
      AUDIT_APP: "web",
      GITHUB_STEP_SUMMARY: summaryPath,
    });
    expect(result.status).toBe(0);

    const summary = readFileSync(summaryPath, "utf8");
    const rows = summary.split("\n").filter((line) => line.startsWith("|"));
    // Header, separator, and exactly seven data rows — no forged eighth.
    expect(rows).toHaveLength(9);
    expect(summary).not.toContain("| fake | row |");
  });

  // A lone CR is a line terminator too — old-Mac line endings, and what a
  // CRLF value degrades to once only the LF is stripped. Escaping \r\n and \n
  // but not \r leaves the one form that still renders as a break.
  it("neutralizes a lone carriage return, not just LF and CRLF", () => {
    const workspaceRoot = makeWorkspace();
    mkdirSync(path.join(workspaceRoot, "src"), { recursive: true });
    writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({
        dependencies: { "@zevaui/components": "1.0.0\r| fake | row |" },
      }),
    );
    writeFileSync(
      path.join(workspaceRoot, "src", "a.tsx"),
      'import { Button } from "@zevaui/components";\n',
    );
    const summaryPath = path.join(workspaceRoot, "summary.md");
    writeFileSync(summaryPath, "");

    const result = runEntry(workspaceRoot, {
      AUDIT_APP: "web",
      GITHUB_STEP_SUMMARY: summaryPath,
    });
    expect(result.status).toBe(0);

    const summary = readFileSync(summaryPath, "utf8");
    expect(summary).not.toContain("\r");
    expect(summary.split(/\r\n|\r|\n/).filter((line) => line.startsWith("|"))).toHaveLength(9);
  });
});
