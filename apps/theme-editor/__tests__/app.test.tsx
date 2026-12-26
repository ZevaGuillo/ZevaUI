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
    const report = () => within(screen.getByRole("region", { name: "Report" }));
    expect(report().queryByText(/color-text-inverse/)).toBeNull();

    await typeBrand("#ffff00");
    expect(report().getAllByText(/color-text-inverse/).length).toBeGreaterThan(0);
    expect(report().getByText("color-text-link")).toBeTruthy();
  });
});
