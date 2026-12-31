import { describe, expect, it } from "vitest";
import { findDeprecatedUse, policyProblems } from "../scripts/deprecation-policy.js";

const TODAY = "2027-01-15";
const menu = {
  component: "OldMenu",
  since: "1.4.0",
  announced: "2027-01-01",
  removeIn: "2027-06-30",
  replacement: "Menu",
};
const registered = {
  name: "OldMenu",
  deprecated: { since: "1.4.0", removeIn: "2027-06-30", replacement: "Menu", note: "Same props." },
};

describe("policyProblems", () => {
  it("accepts a policy that matches the registry, and an empty one", () => {
    expect(policyProblems([menu], [registered, { name: "Button" }], TODAY)).toEqual([]);
    expect(policyProblems([], [{ name: "Button" }], TODAY)).toEqual([]);
  });

  it("reports a deprecated component the policy does not list", () => {
    expect(policyProblems([], [registered], TODAY)).toEqual([
      "OldMenu is deprecated in the registry but missing from the policy.",
    ]);
  });

  it("reports a listed component the registry does not deprecate", () => {
    expect(policyProblems([menu], [{ name: "OldMenu" }], TODAY)).toEqual([
      "OldMenu is in the policy but the registry does not deprecate it.",
    ]);
  });

  it.each([
    ["since", "1.5.0"],
    ["removeIn", "2027-07-31"],
    ["replacement", "Popover"],
  ])("reports a different %s", (field, value) => {
    const problems = policyProblems([{ ...menu, [field]: value }], [registered], TODAY);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(field);
  });

  it.each(["2027-02-30", "2027-6-30", "soon", 20270630])("rejects %s as a date", (removeIn) => {
    const component = { ...registered, deprecated: { ...registered.deprecated, removeIn } };
    expect(policyProblems([{ ...menu, removeIn }], [component], TODAY).join()).toContain(
      "removeIn must be a real date",
    );
  });

  it("needs 90 days between the announcement and the removal", () => {
    const withDates = (announced: string | undefined) =>
      policyProblems([{ ...menu, announced }], [registered], TODAY);
    expect(withDates("2027-04-01")).toEqual([]);
    expect(withDates("2027-04-02").join()).toContain("at least 90 days");
    expect(withDates(undefined).join()).toContain("announced must be a real date");
  });

  // A consumer that never upgrades still imports a component we already
  // removed, so its entry has to outlive the registry's.
  it("keeps an entry for a removed component only once its date has passed", () => {
    expect(policyProblems([menu], [], "2027-06-30")).toEqual([]);
    expect(policyProblems([menu], [], "2027-06-29").join()).toContain("not in the registry");
    const { removeIn, ...undated } = menu;
    expect(policyProblems([undated], [], "2030-01-01").join()).toContain("not in the registry");
  });

  it("reports duplicates and malformed files", () => {
    expect(policyProblems([menu, menu], [registered], TODAY).join()).toContain("more than once");
    expect(policyProblems({}, [], TODAY)).toEqual(["The policy must be an array."]);
    expect(policyProblems([null], [], TODAY).join()).toContain("needs a component and a since");
  });
});

describe("findDeprecatedUse", () => {
  it("returns only the used entries, expired from the removal day on", () => {
    expect(findDeprecatedUse(["Button"], [menu], TODAY)).toEqual([]);
    expect(findDeprecatedUse(["OldMenu"], [menu], "2027-06-29")).toEqual([
      { entry: menu, expired: false },
    ]);
    expect(findDeprecatedUse(["OldMenu"], [menu], "2027-06-30")).toEqual([
      { entry: menu, expired: true },
    ]);
  });

  it("never expires an entry without a date", () => {
    const { removeIn, ...undated } = menu;
    expect(findDeprecatedUse(["OldMenu"], [undated], "2099-01-01")).toEqual([
      { entry: undated, expired: false },
    ]);
  });
});
