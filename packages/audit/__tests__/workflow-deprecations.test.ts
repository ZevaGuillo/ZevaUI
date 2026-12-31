// The deprecation step runs in every consumer's CI (ADR-0014), so its script is
// executed here exactly as the workflow spells it, not only read.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const workflow = readFileSync(path.join(root, ".github/workflows/audit-ds-usage.yml"), "utf8");
const STEP = "      - name: Check deprecated components\n";
const step = workflow.slice(workflow.indexOf(STEP));
const body = step
  .slice(step.indexOf("run: |\n") + "run: |\n".length)
  .replace(/^ {10}/gm, "")
  .trimEnd();

let workspace: string;
beforeEach(() => {
  workspace = mkdtempSync(path.join(tmpdir(), "zevaui-workflow-"));
  writeFileSync(path.join(workspace, "ds-usage-report.json"), '{"components":["Old"]}');
});
afterEach(() => rmSync(workspace, { recursive: true, force: true }));

function checkOutPolicy(policy: unknown) {
  const audit = path.join(workspace, ".zevaui-audit/packages/audit");
  mkdirSync(audit, { recursive: true });
  cpSync(path.join(root, "packages/audit/scripts"), path.join(audit, "scripts"), {
    recursive: true,
  });
  writeFileSync(path.join(audit, "package.json"), '{"type":"module"}');
  writeFileSync(path.join(audit, "deprecations.json"), JSON.stringify(policy));
}

function run(enforce: "true" | "false") {
  // GitHub runs a `run:` block with `bash -e`.
  const { status, stdout, stderr } = spawnSync("bash", ["-e", "-c", body], {
    cwd: workspace,
    encoding: "utf8",
    env: { PATH: process.env.PATH, ENFORCE_DEPRECATIONS: enforce, DS_REF: "v1" },
  });
  return { status, output: stdout + stderr };
}

const expired = { component: "Old", since: "1.0.0", removeIn: "2020-01-01" };

describe("audit-ds-usage.yml: deprecated components", () => {
  it("is opt-in", () => {
    const input = workflow.slice(workflow.indexOf("\n      enforce-deprecations:\n"));
    expect(input).toMatch(
      /^\n {6}enforce-deprecations:\n[\s\S]*?type: boolean\n {8}default: false\n/,
    );
  });

  // A failure must not cost the caller its artifact or its registry submission.
  it("is the last step, and passes the inputs through env", () => {
    expect(workflow).toContain(STEP);
    expect(step.match(/^ {6}- /gm)).toHaveLength(1);
    expect(step).toContain("ENFORCE_DEPRECATIONS: ${{ inputs.enforce-deprecations }}");
    expect(step).toContain("DS_REF: ${{ inputs.ds-ref }}");
    expect(body).not.toContain("${{");
  });

  it("prints nothing when the app uses nothing deprecated", () => {
    checkOutPolicy([]);
    expect(run("false")).toEqual({ status: 0, output: "" });
    expect(run("true")).toEqual({ status: 0, output: "" });
  });

  it("fails on an expired component only with enforcement on", () => {
    checkOutPolicy([expired]);
    expect(run("false").status).toBe(0);
    expect(run("false").output).toContain("::warning::");
    expect(run("true").status).toBe(1);
  });

  // `ds-ref` can be pinned to a revision older than this check.
  it("skips an older ds-ref that has no check, and says so when enforcement is on", () => {
    expect(run("false")).toEqual({ status: 0, output: "" });
    const enforced = run("true");
    expect(enforced.status).toBe(1);
    expect(enforced.output).toContain("::error::");
    expect(enforced.output).toContain("ds-ref");
  });
});
