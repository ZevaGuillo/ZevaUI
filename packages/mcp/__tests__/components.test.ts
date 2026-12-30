import { describe, expect, it } from "vitest";
import { type ComponentEntry, componentSchema, summarizeComponent } from "../src/components.js";

// No shipped component is deprecated today, so the manifest cannot exercise this
// path; the entry is built by hand and passed through the same schema the
// manifest is parsed with.
const entry: ComponentEntry = {
  name: "Legacy",
  className: "zui-legacy",
  clientOnly: true,
  import: "@zevaui/components",
  slots: [],
  variants: [{ axis: "size", values: ["sm", "md"], default: "md" }],
  classNames: ["zui-legacy"],
  tokens: ["--zui-color-bg-surface"],
};

describe("deprecated components", () => {
  it("keeps the deprecation through the schema and into the summary", () => {
    const deprecated = {
      since: "0.6.0",
      removeIn: "2027-06-30",
      replacement: "Button",
      note: "Same props.",
    };
    const parsed = componentSchema.parse({ ...entry, deprecated });

    expect(parsed.deprecated).toEqual(deprecated);
    expect(summarizeComponent(parsed).deprecated).toEqual(deprecated);
  });

  it("omits the key entirely when the component is not deprecated", () => {
    expect(summarizeComponent(entry)).not.toHaveProperty("deprecated");
  });
});
