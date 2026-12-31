import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const script = fileURLToPath(new URL("../scripts/assert-deprecations.js", import.meta.url));
const past = { component: "Old", since: "1.0.0", removeIn: "2020-01-01", replacement: "New" };
const future = { component: "Aging", since: "1.0.0", removeIn: "2999-01-01" };

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "zevaui-deprecations-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function run(
  components: unknown,
  { enforce = "", policy = [past, future] as unknown, dsRef = "v1" } = {},
) {
  const file = (name: string) => path.join(dir, name);
  writeFileSync(file("report.json"), JSON.stringify({ components }));
  writeFileSync(file("policy.json"), JSON.stringify(policy));
  const { status, stdout } = spawnSync(
    process.execPath,
    [script, file("report.json"), file("policy.json")],
    {
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        ENFORCE_DEPRECATIONS: enforce,
        DS_REF: dsRef,
        GITHUB_STEP_SUMMARY: file("summary.md"),
      },
    },
  );
  const summary = existsSync(file("summary.md")) ? readFileSync(file("summary.md"), "utf8") : null;
  return { status, stdout, summary };
}

describe("assert-deprecations", () => {
  it.each(["", "true"])("says nothing when nothing deprecated is used (enforce=%j)", (enforce) => {
    expect(run(["Button"], { enforce })).toEqual({ status: 0, stdout: "", summary: null });
  });

  it("only warns about an expired component by default", () => {
    const { status, stdout, summary } = run(["Old"]);
    expect(status).toBe(0);
    expect(stdout).toMatch(/^::warning::/);
    for (const part of ["Old", "New", "2020-01-01", "v1"]) expect(stdout).toContain(part);
    expect(summary).toContain("Old");
  });

  it("fails on an expired component when enforcement is on", () => {
    const { status, stdout, summary } = run(["Old"], { enforce: "true" });
    expect(status).toBe(1);
    expect(stdout).toMatch(/^::error::/);
    for (const part of ["Old", "New", "2020-01-01", "v1"]) expect(stdout).toContain(part);
    expect(summary).toContain("Old");
  });

  it("only warns before the date, even when enforcement is on", () => {
    const { status, stdout } = run(["Aging"], { enforce: "true" });
    expect(status).toBe(0);
    expect(stdout).toMatch(/^::warning::/);
    expect(stdout).toContain("2999-01-01");
  });

  it("does not let ds-ref forge a workflow command", () => {
    const { stdout } = run(["Old"], { dsRef: "v1\n::error::forged" });
    expect(stdout.trim().split("\n")).toHaveLength(1);
  });

  // A broken check must not break a caller who never asked for it, and must not
  // pass for one who did.
  it("tolerates its own failure unless enforcement is on", () => {
    const tolerated = run("not a list");
    expect(tolerated.status).toBe(0);
    expect(tolerated.stdout).toMatch(/^::warning::/);
    expect(run("not a list", { enforce: "true" }).status).toBe(1);
    expect(run(["Old"], { enforce: "true", policy: {} }).status).toBe(1);
  });
});
