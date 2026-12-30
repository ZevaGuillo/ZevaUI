// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import manifest from "@zevaui/tokens/tokens.manifest.json";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { missingTokens, tokenNamesFromManifest } from "../src/panel/tokens-logic";
import { type TokensEntry, TokensView } from "../src/panel/tokens-view";

afterEach(cleanup);

describe("missingTokens", () => {
  const known = new Set(["--zui-a"]);

  it("returns the referenced names the design system does not have", () => {
    expect(missingTokens(["--zui-a", "--zui-gone"], known)).toEqual(["--zui-gone"]);
    expect(missingTokens(["--zui-a"], known)).toEqual([]);
  });

  it("stays null when the report carries no tokens, never an empty list", () => {
    expect(missingTokens(null, known)).toBeNull();
  });
});

describe("tokenNamesFromManifest", () => {
  it("knows semantic tokens and primitives, both of which ship as CSS variables", () => {
    const names = tokenNamesFromManifest(manifest);
    expect(names.has("--zui-radius-card")).toBe(true);
    expect(names.has("--zui-gray-50")).toBe(true);
    expect(names.size).toBe(manifest.tokens.length + manifest.primitives.length);
  });
});

function entry(overrides: Partial<TokensEntry>): TokensEntry {
  return {
    repository: "acme/web",
    app: "web",
    dsVersion: "0.4.0",
    tokens: ["--zui-a", "--zui-gone"],
    missing: ["--zui-gone"],
    ...overrides,
  };
}

function renderEntries(...entries: TokensEntry[]) {
  return render(createElement(TokensView, { entries })).container;
}

describe("TokensView", () => {
  it("names the missing tokens, the app's version, and every referenced token", () => {
    const container = renderEntries(entry({}));
    expect(container.querySelector('[data-missing="known"]')?.textContent).toBe("--zui-gone");
    expect(container.querySelector('[data-verdict="diverges"]')?.textContent).toContain("0.4.0");
    const referenced = container.querySelector('[data-provenance="known"]');
    expect(referenced?.querySelector("summary")?.textContent).toBe("2 tokens");
    expect(referenced?.querySelectorAll("li")).toHaveLength(2);
  });

  it("raises nothing when every referenced token exists", () => {
    const container = renderEntries(entry({ tokens: ["--zui-a"], missing: [] }));
    expect(container.querySelector('[data-missing="none"]')).not.toBeNull();
    expect(container.querySelector("[data-verdict]")).toBeNull();
    expect(container.querySelector("summary")?.textContent).toBe("1 token");
  });

  it("tells an app that references none from one that did not say", () => {
    const none = renderEntries(entry({ tokens: [], missing: [] }));
    expect(none.querySelector("[data-provenance]")?.getAttribute("data-provenance")).toBe(
      "known-none",
    );
    cleanup();
    const unknown = renderEntries(entry({ tokens: null, missing: null }));
    expect(unknown.querySelector("[data-provenance]")?.getAttribute("data-provenance")).toBe(
      "unknown",
    );
    expect(unknown.querySelector('[data-missing="unknown"]')).not.toBeNull();
    expect(unknown.querySelector('[data-missing="none"]')).toBeNull();
  });

  it("names the repository and the app, and has an empty state", () => {
    renderEntries(entry({}));
    expect(screen.getByRole("heading", { name: "acme/web / web" })).toBeTruthy();
    cleanup();
    renderEntries();
    expect(screen.getByText(/no reports yet/i)).toBeTruthy();
  });

  it("renders a hostile name as text", () => {
    const payload = "<img src=x onerror=alert(1)>";
    const container = renderEntries(entry({ tokens: [payload], missing: [payload] }));
    expect(container.textContent).toContain(payload);
    expect(container.querySelector("img")).toBeNull();
  });
});
