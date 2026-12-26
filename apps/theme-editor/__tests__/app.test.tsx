import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { proposeTheme } from "@zevaui/constraints";
import { afterEach, describe, expect, it } from "vitest";
import { App, INITIAL_BRAND } from "../src/App.js";

afterEach(cleanup);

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
