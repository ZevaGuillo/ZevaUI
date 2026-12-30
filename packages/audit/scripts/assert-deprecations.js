// Tells a consumer which deprecated components it uses (ADR-0014), and fails
// its CI only when it asked for that and the removal date has passed.
//
//   node assert-deprecations.js <report.json> [policy.json]
//
// It reads the report's `components`, not `deprecatedComponents`: that one
// comes from the installed manifest, so it is null without node_modules and
// describes the installed version rather than today's policy.
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { findDeprecatedUse, todayUtc } from "./deprecation-policy.js";

const enforce = process.env.ENFORCE_DEPRECATIONS === "true";

/** @param {string} file */
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

/**
 * One line per annotation: a newline in the caller's `ds-ref` would otherwise
 * start a workflow command of its own.
 *
 * @param {"warning" | "error"} level
 * @param {string} message
 */
function annotate(level, message) {
  const line = message.replace(/[\r\n]+/g, " ");
  console.log(`::${level}::[deprecations] ${line.replaceAll("%", "%25")}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n> **Deprecated component**: ${line}\n`);
  }
}

/**
 * @param {import("./deprecation-policy.js").PolicyEntry} entry
 * @param {boolean} expired
 */
function describe({ component, since, removeIn, replacement }, expired) {
  const deadline =
    removeIn === undefined
      ? "It has no removal date yet."
      : `Its removal date ${expired ? "was" : "is"} ${removeIn}.`;
  const advice = replacement === undefined ? "" : ` Use ${replacement} instead.`;
  const source = `Policy: ZevaUI at ${process.env.DS_REF || "an unknown revision"}.`;
  return `${component} is deprecated since ${since}. ${deadline}${advice} ${source}`;
}

try {
  const [reportPath, policyPath = fileURLToPath(new URL("../deprecations.json", import.meta.url))] =
    process.argv.slice(2);
  const { components } = readJson(reportPath);
  const policy = readJson(policyPath);
  if (!Array.isArray(components) || !Array.isArray(policy)) {
    throw new Error("the report's components and the policy must both be lists");
  }
  for (const { entry, expired } of findDeprecatedUse(components, policy, todayUtc())) {
    const fails = enforce && expired;
    annotate(fails ? "error" : "warning", describe(entry, expired));
    if (fails) process.exitCode = 1;
  }
} catch (error) {
  // A broken check must not break a caller who never asked for it, and must not
  // pass for one who did.
  const reason = error instanceof Error ? error.message : String(error);
  annotate(enforce ? "error" : "warning", `The check could not run: ${reason}`);
  if (enforce) process.exitCode = 1;
}
