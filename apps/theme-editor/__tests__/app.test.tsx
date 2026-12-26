import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { proposeTheme, validateTheme } from "@zevaui/constraints";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App, INITIAL_BRAND } from "../src/App.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const preview = () => screen.getByRole("region", { name: "Preview" });
const brandField = () => screen.getByRole("textbox", { name: "Brand color" });
const token = (name: string) => preview().style.getPropertyValue(`--zui-${name}`);

async function typeBrand(value: string) {
  const user = userEvent.setup();
  await user.clear(brandField());
  await user.type(brandField(), value);
  return user;
}

const report = () => within(screen.getByRole("region", { name: "Report" }));

async function editToken(group: string, name: string, value: string) {
  const user = userEvent.setup();
  const colors = within(screen.getByRole("region", { name: "Colors" }));
  await user.click(colors.getByText(group));
  const field = screen.getByRole("textbox", { name });
  await user.clear(field);
  await user.type(field, value);
  return { user, field };
}

describe("theme editor", () => {
  it("injects every proposed color into the preview and nowhere else", () => {
    render(<App />);
    const { colors } = proposeTheme({ id: "light", brandColor: INITIAL_BRAND }).theme;
    for (const [name, value] of Object.entries(colors)) {
      expect({ name, value: token(name) }).toEqual({ name, value });
    }
    expect(document.documentElement.style.cssText).toBe("");
  });

  it("follows the brand color as it is typed", async () => {
    render(<App />);
    await typeBrand("#7c3aed");
    expect(token("color-accent-default")).toBe("#7c3aed");
  });

  it("switches the base theme, class included, so shadows follow too", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("radio", { name: "Dark" }));
    const { colors } = proposeTheme({ id: "dark", brandColor: INITIAL_BRAND }).theme;
    expect(token("color-bg-canvas")).toBe(colors["color-bg-canvas"]);
    expect(preview().classList.contains("theme-dark")).toBe(true);
  });

  it("keeps the last readable color on screen and explains an unreadable one", async () => {
    render(<App />);
    await typeBrand("nope");
    expect(token("color-accent-default")).toBe(INITIAL_BRAND);
    expect(brandField().getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/Use a hex color/)).toBeTruthy();
  });

  it("shows warnings and adjustments for a brand the contract cannot vouch for", async () => {
    render(<App />);
    expect(report().queryByText(/color-text-inverse/)).toBeNull();

    await typeBrand("#ffff00");
    expect(report().getAllByText(/color-text-inverse/).length).toBeGreaterThan(0);
    expect(report().getByText("color-text-link")).toBeTruthy();
  });
});

describe("editing single tokens", () => {
  it("offers one field per color token", () => {
    const { container } = render(<App />);
    const labels = [...container.querySelectorAll("details label")].map((el) => el.textContent);
    const { colors } = proposeTheme({ id: "light", brandColor: INITIAL_BRAND }).theme;
    expect(labels.sort()).toEqual(Object.keys(colors).sort());
  });

  it("rejects a color that breaks a pair, naming the pair and its ratio", async () => {
    render(<App />);
    await editToken("Text", "color-text-default", "#cccccc");
    expect(token("color-text-default")).toBe("#cccccc");
    expect(report().getByText(/fails the contrast contract/)).toBeTruthy();
    expect(
      report().getByText(/"color-text-default" and "color-bg-surface" is 1\.61, below .* 4\.5/),
    ).toBeTruthy();
  });

  it("re-checks the pairs the contract does not cover", async () => {
    render(<App />);
    await editToken("Accent", "color-accent-default", "#ffff00");
    expect(
      report().getByText(/"color-text-inverse" on "color-accent-default" is 1\.07/),
    ).toBeTruthy();
  });

  it("keeps an edit when the brand changes, and gives it back on reset", async () => {
    render(<App />);
    const { user } = await editToken("Text", "color-text-default", "#112233");
    await typeBrand("#7c3aed");
    expect(token("color-text-default")).toBe("#112233");

    await user.click(screen.getByRole("button", { name: "Reset color-text-default" }));
    const { colors } = proposeTheme({ id: "light", brandColor: "#7c3aed" }).theme;
    expect(token("color-text-default")).toBe(colors["color-text-default"]);
    expect(screen.queryByRole("button", { name: "Reset color-text-default" })).toBeNull();
  });

  it("keeps each base theme's edits to itself", async () => {
    render(<App />);
    const { user } = await editToken("Text", "color-text-default", "#112233");
    await user.click(screen.getByRole("radio", { name: "Dark" }));
    expect(token("color-text-default")).not.toBe("#112233");
    await user.click(screen.getByRole("radio", { name: "Light" }));
    expect(token("color-text-default")).toBe("#112233");
  });

  it("never lets an unreadable color into the theme", async () => {
    render(<App />);
    const { user, field } = await editToken("Border", "color-border-subtle", "nope");
    const { colors } = proposeTheme({ id: "light", brandColor: INITIAL_BRAND }).theme;
    expect(token("color-border-subtle")).toBe(colors["color-border-subtle"]);
    expect(field.getAttribute("aria-invalid")).toBe("true");

    await user.click(screen.getByRole("button", { name: "Reset color-border-subtle" }));
    expect((field as HTMLInputElement).value).toBe(colors["color-border-subtle"]);
  });
});

describe("exporting", () => {
  const copyButton = () => screen.getByRole("button", { name: "Copy JSON" });
  const downloadButton = () => screen.getByRole("button", { name: "Download JSON" });

  it("copies the theme in the shape validate_theme reads", async () => {
    render(<App />);
    const { user } = await editToken("Text", "color-text-default", "#112233");
    await user.click(copyButton());

    const { theme, colors, ...rest } = JSON.parse(await navigator.clipboard.readText());
    const proposed = proposeTheme({ id: "light", brandColor: INITIAL_BRAND }).theme.colors;
    expect({ theme, colors, rest }).toEqual({
      theme: "light",
      colors: { ...proposed, "color-text-default": "#112233" },
      rest: {},
    });
    expect(validateTheme({ id: theme, colors }).pass).toBe(true);
    expect(screen.getByText("Copied.")).toBeTruthy();
  });

  it("downloads the same JSON as a file named after the base theme", async () => {
    const blobs: Blob[] = [];
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: (blob: Blob) => `blob:${blobs.push(blob)}`,
        revokeObjectURL: () => {},
      }),
    );
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    render(<App />);
    await userEvent.click(downloadButton());

    expect(names).toEqual(["zevaui-theme-light.json"]);
    expect(blobs[0]?.size).toBeGreaterThan(0);
    expect(blobs[0]?.type).toBe("application/json");
  });

  it("is off while the theme fails the contract, and says why", async () => {
    render(<App />);
    expect(copyButton().hasAttribute("disabled")).toBe(false);
    await editToken("Text", "color-text-default", "#cccccc");
    expect(copyButton().hasAttribute("disabled")).toBe(true);
    expect(downloadButton().hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(/Export is off/)).toBeTruthy();
  });

  it("points to the download when the browser refuses the clipboard", async () => {
    render(<App />);
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    await user.click(copyButton());
    expect(await screen.findByText(/Could not copy/)).toBeTruthy();
  });
});

describe("importing", () => {
  const importField = () => screen.getByRole("textbox", { name: "Theme JSON" });
  const dark = proposeTheme({ id: "dark", brandColor: "#7c3aed" });

  async function importJson(value: unknown) {
    const user = userEvent.setup();
    await user.click(importField());
    await user.paste(typeof value === "string" ? value : JSON.stringify(value));
    await user.click(screen.getByRole("button", { name: "Import" }));
    return user;
  }

  it.each([
    ["the shape it exports", { theme: "dark", colors: dark.theme.colors }],
    ["the output of propose_theme", dark],
    ["a bare theme", dark.theme],
  ])("loads %s", async (_, value) => {
    render(<App />);
    await importJson(value);
    for (const [name, color] of Object.entries(dark.theme.colors)) {
      expect({ name, value: token(name) }).toEqual({ name, value: color });
    }
    expect(preview().classList.contains("theme-dark")).toBe(true);
    expect((brandField() as HTMLInputElement).value).toBe("#7c3aed");
    expect(screen.getByText("Theme imported.")).toBeTruthy();
  });

  it("marks as edits only the colors that differ from the proposal", async () => {
    render(<App />);
    await importJson({
      theme: "dark",
      colors: { ...dark.theme.colors, "color-text-default": "#fefefe" },
    });
    expect(token("color-text-default")).toBe("#fefefe");
    const resets = [...document.querySelectorAll('button[aria-label^="Reset "]')];
    expect(resets.map((el) => el.getAttribute("aria-label"))).toEqual(["Reset color-text-default"]);
  });

  it("replaces earlier edits and half-typed text", async () => {
    render(<App />);
    await editToken("Text", "color-text-default", "#112233");
    await typeBrand("nope");
    const light = proposeTheme({ id: "light", brandColor: "#7c3aed" }).theme;
    await importJson(light);
    expect(token("color-text-default")).toBe(light.colors["color-text-default"]);
    expect((brandField() as HTMLInputElement).value).toBe("#7c3aed");
  });

  it("loads a failing theme so it can be fixed here", async () => {
    render(<App />);
    await importJson({
      theme: "dark",
      colors: { ...dark.theme.colors, "color-text-default": "#111111" },
    });
    expect(report().getByText(/fails the contrast contract/)).toBeTruthy();
  });

  it("names the colors it had to derive and the ones it ignored", async () => {
    render(<App />);
    const { "color-text-muted": _, ...colors } = dark.theme.colors;
    await importJson({ theme: "dark", colors: { ...colors, "color-made-up": "#000000" } });
    expect(token("color-text-muted")).toBe(dark.theme.colors["color-text-muted"]);
    expect(
      screen.getByText(/Missing, derived from the brand color: color-text-muted/),
    ).toBeTruthy();
    expect(screen.getByText(/Not a ZevaUI color, ignored: color-made-up/)).toBeTruthy();
  });

  it.each([
    ["text that is not JSON", "{nope", /not valid JSON/],
    ["JSON without colors", { theme: "dark" }, /"colors"/],
    ["a null", null, /"colors"/],
    ["an unknown base theme", { theme: "toString", colors: {} }, /light, dark, high-contrast/],
    [
      "an unreadable color",
      { theme: "dark", colors: { ...dark.theme.colors, "color-text-default": "red" } },
      /^Not a hex or oklch\(L C H\) color: color-text-default\.$/,
    ],
    [
      "a color that is not text",
      { theme: "dark", colors: { ...dark.theme.colors, "color-text-default": 7 } },
      /^Not a hex or oklch\(L C H\) color: color-text-default\.$/,
    ],
  ])("refuses %s and leaves the theme alone", async (_, value, message) => {
    render(<App />);
    const before = preview().style.cssText;
    await importJson(value);
    expect(screen.getByText(message)).toBeTruthy();
    expect(importField().getAttribute("aria-invalid")).toBe("true");
    expect(preview().style.cssText).toBe(before);
  });
});

// An overlay mounted on <body> would show the editor's colors, not the theme's.
describe("overlays in the preview", () => {
  it.each([
    ["dialog", "Delete", "dialog"],
    ["menu", "More actions", "menu"],
    ["select", /Plan/, "listbox"],
  ])("opens the %s inside the themed element", async (_, trigger, role) => {
    // jsdom has no CSS.escape, which the list box calls to find its options.
    vi.stubGlobal("CSS", { escape: (value: string) => value });
    render(<App />);
    const themed = preview();
    await userEvent.click(within(themed).getByRole("button", { name: trigger }));
    expect(themed.contains(await screen.findByRole(role))).toBe(true);
  });

  it("closes the dialog from its footer", async () => {
    render(<App />);
    const user = userEvent.setup();
    await user.click(within(preview()).getByRole("button", { name: "Delete" }));
    const dialog = within(await screen.findByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: "Keep it" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
