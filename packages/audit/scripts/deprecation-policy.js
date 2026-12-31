// The deprecation policy: which components are on their way out, and when
// (ADR-0014). `deprecations.json` is committed because the reusable workflow
// checks this repository out without building it, so the components manifest
// does not exist there. Dates are `YYYY-MM-DD` in UTC and compare as strings.

/**
 * `announced` is the day the deprecation was published. The registry does not
 * have it: its `since` is a version, which says nothing about how much notice
 * consumers got.
 *
 * @typedef {{
 *   component: string, since: string,
 *   announced?: string, removeIn?: string, replacement?: string,
 * }} PolicyEntry
 * @typedef {{ name: string, deprecated?: Record<string, unknown> }} RegisteredComponent
 */

export const MIN_GRACE_DAYS = 90;
const DAY_MS = 86_400_000;

/** @param {unknown} value @returns {value is string} */
function isDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  // The round trip rejects days that do not exist, such as February 30.
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** @param {any} entry @returns {string[]} */
function dateProblems({ component, announced, removeIn }) {
  if (removeIn === undefined) return [];
  const invalid = Object.entries({ announced, removeIn })
    .filter(([, value]) => !isDate(value))
    .map(([field]) => `${component}: ${field} must be a real date, as YYYY-MM-DD.`);
  if (invalid.length > 0) return invalid;
  return Date.parse(removeIn) - Date.parse(announced) < MIN_GRACE_DAYS * DAY_MS
    ? [`${component}: removeIn must be at least ${MIN_GRACE_DAYS} days after announced.`]
    : [];
}

/**
 * @param {any} entry
 * @param {RegisteredComponent | undefined} registered
 * @param {string} today
 * @returns {string[]}
 */
function registryProblems(entry, registered, today) {
  const { component } = entry;
  if (registered === undefined) {
    // An already removed component stays listed for the consumers that never
    // upgraded. Before its date, this is a typo or an early removal.
    return isDate(entry.removeIn) && entry.removeIn <= today
      ? []
      : [`${component} is not in the registry and its removal date has not passed.`];
  }
  const { deprecated } = registered;
  if (deprecated === undefined) {
    return [`${component} is in the policy but the registry does not deprecate it.`];
  }
  return ["since", "removeIn", "replacement"]
    .filter((field) => entry[field] !== deprecated[field])
    .map(
      (field) =>
        `${component}: ${field} is ${entry[field]} in the policy and ${deprecated[field]} in the registry.`,
    );
}

/**
 * Everything wrong with the policy, as sentences. Empty means it can ship.
 *
 * @param {unknown} policy
 * @param {readonly RegisteredComponent[]} components
 * @param {string} today
 * @returns {string[]}
 */
export function policyProblems(policy, components, today) {
  if (!Array.isArray(policy)) return ["The policy must be an array."];
  const registry = new Map(components.map((component) => [component.name, component]));
  const listed = new Set();
  const problems = [];
  for (const entry of policy) {
    if (typeof entry?.component !== "string" || typeof entry.since !== "string") {
      problems.push(`${JSON.stringify(entry)} needs a component and a since.`);
      continue;
    }
    if (listed.has(entry.component)) problems.push(`${entry.component} is listed more than once.`);
    listed.add(entry.component);
    problems.push(
      ...dateProblems(entry),
      ...registryProblems(entry, registry.get(entry.component), today),
    );
  }
  for (const { name, deprecated } of components) {
    if (deprecated !== undefined && !listed.has(name)) {
      problems.push(`${name} is deprecated in the registry but missing from the policy.`);
    }
  }
  return problems;
}

/**
 * @param {readonly string[]} components
 * @param {readonly PolicyEntry[]} policy
 * @param {string} today
 * @returns {Array<{ entry: PolicyEntry, expired: boolean }>}
 */
export function findDeprecatedUse(components, policy, today) {
  const used = new Set(components);
  return policy
    .filter((entry) => used.has(entry.component))
    .map((entry) => ({ entry, expired: entry.removeIn !== undefined && entry.removeIn <= today }));
}

/** @returns {string} */
export const todayUtc = () => new Date().toISOString().slice(0, 10);
