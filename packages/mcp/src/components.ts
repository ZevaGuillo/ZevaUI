import { createRequire } from "node:module";
import { z } from "zod";

/** One component exactly as `@zevaui/components` describes it in its built manifest. */
export const componentSchema = z.object({
  name: z.string(),
  className: z.string(),
  clientOnly: z.boolean(),
  import: z.string(),
  slots: z.array(z.string()),
  variants: z.array(
    z.object({ axis: z.string(), values: z.array(z.string()), default: z.string().optional() }),
  ),
  classNames: z.array(z.string()),
  tokens: z.array(z.string()),
  deprecated: z
    .object({
      since: z.string(),
      removeIn: z.string().optional(),
      replacement: z.string().optional(),
      note: z.string().optional(),
    })
    .optional(),
});

export type ComponentEntry = z.infer<typeof componentSchema>;

/** Enough to choose a component; `get_component` carries the rest. */
export const componentSummarySchema = componentSchema
  .pick({ name: true, import: true, clientOnly: true, slots: true, deprecated: true })
  .extend({ variants: z.array(z.string()) });

export type ComponentSummary = z.infer<typeof componentSummarySchema>;

// Read through the package's own export and parsed on load: a copy taken at build
// time would drift from the installed version, and a manifest whose shape changed
// should stop the server here rather than hand an agent a malformed answer.
const { components } = z
  .object({ components: z.array(componentSchema).nonempty() })
  .parse(createRequire(import.meta.url)("@zevaui/components/components.manifest.json"));

export const componentNames = components.map((component) => component.name);

export const summarizeComponent = (component: ComponentEntry): ComponentSummary => ({
  name: component.name,
  import: component.import,
  clientOnly: component.clientOnly,
  slots: component.slots,
  variants: component.variants.map((variant) => variant.axis),
  ...(component.deprecated !== undefined ? { deprecated: component.deprecated } : {}),
});

export const listComponents = (): ComponentSummary[] => components.map(summarizeComponent);

export function getComponent(name: string): ComponentEntry {
  const component = components.find((candidate) => candidate.name === name);
  if (component === undefined) {
    throw new Error(`Unknown component "${name}". Valid names: ${componentNames.join(", ")}.`);
  }
  return component;
}
