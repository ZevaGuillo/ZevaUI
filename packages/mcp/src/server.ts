import { createRequire } from "node:module";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { proposeTheme, type ViolationRule } from "@zevaui/constraints";
import { z } from "zod";
import {
  componentNames,
  componentSchema,
  componentSummarySchema,
  getComponent,
  listComponents,
} from "./components.js";
import { type ThemeId, themeFor, themeIds } from "./themes.js";
import { validateThemeRequest } from "./validate.js";

const violationRules = [
  "missing-token",
  "invalid-color",
  "low-contrast",
] as const satisfies readonly ViolationRule[];

const violationSchema = {
  rule: z.enum(violationRules),
  tokens: z.array(z.string()),
  expected: z.string(),
  actual: z.string(),
  message: z.string(),
};

// Resolved relative to the module so it works both from src/ (tests) and from
// the compiled dist/ artifact — never hardcoded, so changesets bumps propagate.
const { version } = createRequire(import.meta.url)("../package.json") as {
  version: string;
};

const validateThemeInputSchema = {
  theme: z.enum(themeIds),
  colors: z.record(z.string(), z.string()).optional(),
};

const validateThemeOutputSchema = {
  pass: z.boolean(),
  violations: z.array(z.object(violationSchema)),
};

const proposeThemeInputSchema = {
  theme: z.enum(themeIds),
  brandColor: z.string(),
  strict: z.boolean().optional(),
};

const proposeThemeOutputSchema = {
  theme: z.object({ id: z.string(), colors: z.record(z.string(), z.string()) }),
  validation: z.object(validateThemeOutputSchema),
  adjustments: z.array(
    z.object({ token: z.string(), from: z.string(), to: z.string(), reason: z.string() }),
  ),
  warnings: z.array(z.string()),
};

export function createServer(): McpServer {
  const server = new McpServer({ name: "@zevaui/mcp", version });

  registerTokenResources(server);
  registerValidateThemeTool(server);
  registerProposeThemeTool(server);
  registerComponentTools(server);

  return server;
}

function registerTokenResources(server: McpServer): void {
  for (const id of themeIds) {
    server.registerResource(
      `tokens-${id}`,
      `zevaui://tokens/${id}`,
      {
        title: `${id} theme tokens`,
        description: `The full flat token set for the "${id}" theme.`,
        mimeType: "application/json",
      },
      (uri) => ({
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(themeFor(id).colors, null, 2),
          },
        ],
      }),
    );
  }
}

function registerValidateThemeTool(server: McpServer): void {
  server.registerTool(
    "validate_theme",
    {
      title: "Validate theme",
      description:
        "Validates a set of theme tokens against the design system's contrast contract. " +
        `Valid theme ids: ${themeIds.join(", ")}. The "high-contrast" theme requires a ` +
        '7.0:1 minimum contrast ratio; "light" and "dark" require 4.5:1 for text. ' +
        "Non-text pairs (borders, and tone-default against their own tone-subtle fill) " +
        "are additionally checked against a flat 3.0:1 floor (WCAG 1.4.11), the same " +
        "across every theme including high-contrast. Omit `colors` to self-check the " +
        "built-in palette for `theme`.",
      inputSchema: validateThemeInputSchema,
      outputSchema: validateThemeOutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (input: { theme: ThemeId; colors?: Record<string, string> }) => {
      const result = validateThemeRequest(input);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );
}

function registerProposeThemeTool(server: McpServer): void {
  server.registerTool(
    "propose_theme",
    {
      title: "Propose theme",
      description:
        "Derives every color token of a theme from one brand color and validates the result. " +
        "`brandColor` is hex or `oklch(L C H)` and reaches the accent exactly as given. " +
        "`adjustments` lists the tokens moved to clear a contrast floor. Always read `warnings`, " +
        "even when `validation.pass` is true: they report pairs the contract does not cover, " +
        "such as button text on the accent. Set `strict` to get an error instead of warnings.",
      inputSchema: proposeThemeInputSchema,
      outputSchema: proposeThemeOutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ theme, brandColor, strict }: { theme: ThemeId; brandColor: string; strict?: boolean }) => {
      const result = proposeTheme({ id: theme, brandColor, strict });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );
}

function registerComponentTools(server: McpServer): void {
  server.registerTool(
    "list_components",
    {
      title: "List components",
      description:
        "Lists every component @zevaui/components ships: its name, import path, whether it is " +
        "client-only, its slots and the names of its variant axes. Call get_component for the " +
        "values and defaults of each axis.",
      inputSchema: {},
      outputSchema: { components: z.array(componentSummarySchema) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => {
      const result = { components: listComponents() };
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "get_component",
    {
      title: "Get component",
      description:
        "Returns one component's full metadata: variant axes with their values and defaults, " +
        "slots, emitted class names and the design tokens it consumes. A variant without a " +
        "`default` has none declared. Covers styling metadata only, not the full React props.",
      inputSchema: { name: z.enum(componentNames) },
      outputSchema: componentSchema.shape,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ name }: { name: string }) => {
      const result = getComponent(name);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );
}
