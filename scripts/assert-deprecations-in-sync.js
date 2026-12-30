// Fails when packages/audit/deprecations.json and the component registry
// disagree about what is deprecated (ADR-0014). Consumers' CI reads the first,
// the Panel and the MCP server read the second.
//
// Root-level because it joins two packages. It reads the built manifest, so it
// runs after the build.
import { readFileSync } from "node:fs";
import { policyProblems, todayUtc } from "../packages/audit/scripts/deprecation-policy.js";

/** @param {string} file */
const readJson = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));

const policy = readJson("../packages/audit/deprecations.json");
const { components } = readJson("../packages/components/dist/components.manifest.json");
const problems = policyProblems(policy, components, todayUtc());

for (const problem of problems) console.error(`[deprecations-in-sync] ${problem}`);
if (problems.length > 0) process.exit(1);
console.log(
  `[deprecations-in-sync] ok: ${components.length} components, ${policy.length} policy entries.`,
);
