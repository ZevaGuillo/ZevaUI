import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { createServer } from "../src/server.js";
import { themeFor } from "../src/themes.js";

// Deliberately the manifest and not themeFor(): the deep-equality below already
// compares against the projected theme, so deriving the count from the same object
// would be tautological. The manifest is an independent source, making the two
// assertions cover different invariants.
const manifest = JSON.parse(
  readFileSync(
    createRequire(import.meta.url).resolve("@zevaui/tokens/tokens.manifest.json"),
    "utf8",
  ),
);

// Read raw rather than through src/components.ts: the server parses the manifest
// with a schema, and a schema silently strips keys it does not know. Comparing
// against the raw file is what makes a dropped field fail. `generated` is a build
// timestamp and is never compared.
const componentsManifest = JSON.parse(
  readFileSync(
    createRequire(import.meta.url).resolve("@zevaui/components/components.manifest.json"),
    "utf8",
  ),
) as { components: { name: string; variants: { axis: string }[] }[] };

async function connectedClient() {
  const mcpServer = createServer();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test-client", version: "0.0.0" });
  await Promise.all([client.connect(clientTransport), mcpServer.server.connect(serverTransport)]);
  return client;
}

describe("createServer / server info", () => {
  it("reports the version from package.json, never a hardcoded one", async () => {
    const client = await connectedClient();
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      version: string;
    };
    expect(client.getServerVersion()?.version).toBe(pkg.version);
  });
});

describe("createServer / tools", () => {
  it("registers exactly the tools it can back with real data", async () => {
    const client = await connectedClient();
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "get_component",
      "list_components",
      "propose_theme",
      "validate_theme",
    ]);
  });
});

describe("createServer / resources", () => {
  it("registers exactly three token resources", async () => {
    const client = await connectedClient();
    const { resources } = await client.listResources();
    const uris = resources.map((r) => r.uri).sort();
    expect(uris).toEqual([
      "zevaui://tokens/dark",
      "zevaui://tokens/high-contrast",
      "zevaui://tokens/light",
    ]);
  });

  it("reads the high-contrast resource as JSON matching every declared token", async () => {
    const client = await connectedClient();
    const { contents } = await client.readResource({ uri: "zevaui://tokens/high-contrast" });
    expect(contents[0]?.mimeType).toBe("application/json");
    const parsed = JSON.parse(contents[0]?.text as string);
    expect(Object.keys(parsed)).toHaveLength(manifest.tokens.length);
    expect(parsed).toEqual(themeFor("high-contrast").colors);
  });
});

describe("createServer / validate_theme tool", () => {
  it("passes for a self-check on high-contrast", async () => {
    const client = await connectedClient();
    const result = await client.callTool({
      name: "validate_theme",
      arguments: { theme: "high-contrast" },
    });

    expect(result.structuredContent).toMatchObject({ pass: true });
    expect(JSON.parse((result.content as { text: string }[])[0]?.text ?? "")).toEqual(
      result.structuredContent,
    );
  });

  it("fails the light palette against the high-contrast threshold", async () => {
    const client = await connectedClient();
    const result = await client.callTool({
      name: "validate_theme",
      arguments: { theme: "high-contrast", colors: themeFor("light").colors },
    });

    const structured = result.structuredContent as {
      pass: boolean;
      violations: { expected: string }[];
    };
    expect(structured.pass).toBe(false);
    expect(structured.violations.some((v) => v.expected === "7.0")).toBe(true);
  });

  it("returns an error for an unknown theme id", async () => {
    const client = await connectedClient();
    const result = await client.callTool({
      name: "validate_theme",
      arguments: { theme: "solarized" },
    });

    expect(result.isError).toBe(true);
    const text = (result.content as { text: string }[])[0]?.text ?? "";
    expect(text).toMatch(/validation error/i);
  });

  it("round-trips the dark resource back through the tool", async () => {
    const client = await connectedClient();
    const { contents } = await client.readResource({ uri: "zevaui://tokens/dark" });
    const colors = JSON.parse(contents[0]?.text as string);

    const result = await client.callTool({
      name: "validate_theme",
      arguments: { theme: "dark", colors },
    });

    expect(result.structuredContent).toMatchObject({ pass: true });
  });
});

describe("createServer / list_components tool", () => {
  it("summarizes every component the manifest declares, in manifest order", async () => {
    const client = await connectedClient();
    const result = await client.callTool({ name: "list_components", arguments: {} });

    const { components } = result.structuredContent as { components: { name: string }[] };
    expect(components.length).toBeGreaterThan(0);
    expect(components.map((c) => c.name)).toEqual(componentsManifest.components.map((c) => c.name));
    expect(components.find((c) => c.name === "Card")).toEqual({
      name: "Card",
      import: "@zevaui/components",
      clientOnly: false,
      slots: ["root", "header", "body", "footer"],
      variants: ["surface", "shadow"],
    });
    expect(JSON.parse((result.content as { text: string }[])[0]?.text ?? "")).toEqual(
      result.structuredContent,
    );
  });
});

describe("createServer / get_component tool", () => {
  it.each(componentsManifest.components.map((c) => [c.name, c] as const))(
    "returns the full manifest entry for %s",
    async (name, entry) => {
      const client = await connectedClient();
      const result = await client.callTool({ name: "get_component", arguments: { name } });

      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toEqual(entry);
      expect(JSON.parse((result.content as { text: string }[])[0]?.text ?? "")).toEqual(entry);
    },
  );

  it("rejects an unknown component and names the valid ones", async () => {
    const client = await connectedClient();
    const result = await client.callTool({
      name: "get_component",
      arguments: { name: "Carousel" },
    });

    expect(result.isError).toBe(true);
    const text = (result.content as { text: string }[])[0]?.text ?? "";
    expect(text).toMatch(/validation error/i);
    expect(text).toContain("Button");
  });
});

describe("createServer / propose_theme tool", () => {
  type Proposal = {
    theme: { id: string; colors: Record<string, string> };
    validation: { pass: boolean };
    adjustments: { token: string; from: string }[];
    warnings: string[];
  };

  async function propose(args: Record<string, unknown>) {
    const client = await connectedClient();
    const result = await client.callTool({ name: "propose_theme", arguments: args });
    const text = (result.content as { text: string }[])[0]?.text ?? "";
    return { client, result, text, proposal: result.structuredContent as Proposal };
  }

  it.each(["light", "dark", "high-contrast"])(
    "proposes a %s theme that validate_theme accepts as is",
    async (theme) => {
      const { client, text, proposal } = await propose({ theme, brandColor: "#7c3aed" });
      expect(JSON.parse(text)).toEqual(proposal);
      expect(proposal.theme.id).toBe(theme);
      expect(proposal.theme.colors["color-accent-default"]).toBe("#7c3aed");

      const validated = await client.callTool({
        name: "validate_theme",
        arguments: { theme, colors: proposal.theme.colors },
      });
      expect(validated.structuredContent).toEqual(proposal.validation);
      expect(proposal.validation.pass).toBe(true);
    },
  );

  it("carries the adjustments and warnings through to the client", async () => {
    const { proposal } = await propose({ theme: "light", brandColor: "#ffff00" });
    expect(proposal.adjustments).toContainEqual(
      expect.objectContaining({ token: "color-text-link", from: "#ffff00" }),
    );
    expect(proposal.warnings).toContainEqual(expect.stringContaining("color-text-inverse"));
  });

  it("returns an error naming the problem under strict", async () => {
    const { result, text } = await propose({
      theme: "light",
      brandColor: "#ffff00",
      strict: true,
    });
    expect(result.isError).toBe(true);
    expect(text).toContain("color-text-inverse");
  });

  it("returns an error for a color it cannot read", async () => {
    const { result, text } = await propose({ theme: "light", brandColor: "red" });
    expect(result.isError).toBe(true);
    expect(text).toContain("brandColor");
  });
});
