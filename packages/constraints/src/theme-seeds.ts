/**
 * Where each generated token starts: the lightness and chroma of the shipped
 * palette. `"brand"` takes the brand color's hue; a number keeps its own, because
 * danger, success and warning mean something a brand color must not repaint.
 *
 * The four tokens derived straight from the brand color are not listed here.
 */
export type Seed = { readonly l: number; readonly c: number; readonly hue: number | "brand" };

export type ProposableThemeId = "light" | "dark" | "high-contrast";

export const themeSeeds: Readonly<Record<ProposableThemeId, Readonly<Record<string, Seed>>>> = {
  light: {
    "color-text-default": { l: 0.21, c: 0.034, hue: "brand" },
    "color-text-secondary": { l: 0.446, c: 0.03, hue: "brand" },
    "color-text-muted": { l: 0.538, c: 0.0274, hue: "brand" },
    "color-text-inverse": { l: 1, c: 0, hue: "brand" },
    "color-text-danger": { l: 0.577, c: 0.245, hue: 27.325 },
    "color-text-success": { l: 0.527, c: 0.154, hue: 150.069 },
    "color-bg-canvas": { l: 0.985, c: 0.002, hue: "brand" },
    "color-bg-surface": { l: 1, c: 0, hue: "brand" },
    "color-bg-subtle": { l: 0.967, c: 0.003, hue: "brand" },
    "color-bg-muted": { l: 0.928, c: 0.006, hue: "brand" },
    "color-bg-inverse": { l: 0.21, c: 0.034, hue: "brand" },
    "color-border-default": { l: 0.928, c: 0.006, hue: "brand" },
    "color-border-subtle": { l: 0.967, c: 0.003, hue: "brand" },
    "color-border-strong": { l: 0.551, c: 0.027, hue: "brand" },
    "color-accent-subtle": { l: 0.932, c: 0.032, hue: "brand" },
    "color-danger-default": { l: 0.577, c: 0.245, hue: 27.325 },
    "color-danger-subtle": { l: 0.936, c: 0.032, hue: 17.717 },
    "color-success-default": { l: 0.527, c: 0.154, hue: 150.069 },
    "color-success-subtle": { l: 0.962, c: 0.044, hue: 156.743 },
    "color-warning-default": { l: 0.555, c: 0.163, hue: 48.998 },
    "color-warning-subtle": { l: 0.962, c: 0.059, hue: 95.617 },
  },
  dark: {
    "color-text-default": { l: 0.985, c: 0.002, hue: "brand" },
    "color-text-secondary": { l: 0.872, c: 0.01, hue: "brand" },
    // biome-ignore lint/suspicious/noApproximativeNumericConstant: a palette lightness, not 1/√2.
    "color-text-muted": { l: 0.707, c: 0.022, hue: "brand" },
    "color-text-inverse": { l: 0, c: 0, hue: "brand" },
    "color-text-danger": { l: 0.704, c: 0.191, hue: 22.216 },
    "color-text-success": { l: 0.792, c: 0.209, hue: 151.711 },
    "color-bg-canvas": { l: 0.13, c: 0.028, hue: "brand" },
    "color-bg-surface": { l: 0.21, c: 0.034, hue: "brand" },
    "color-bg-subtle": { l: 0.278, c: 0.033, hue: "brand" },
    "color-bg-muted": { l: 0.373, c: 0.034, hue: "brand" },
    "color-bg-inverse": { l: 0.985, c: 0.002, hue: "brand" },
    "color-border-default": { l: 0.278, c: 0.033, hue: "brand" },
    "color-border-subtle": { l: 0.278, c: 0.033, hue: "brand" },
    "color-border-strong": { l: 0.551, c: 0.027, hue: "brand" },
    "color-accent-subtle": { l: 0.379, c: 0.146, hue: "brand" },
    "color-danger-default": { l: 0.704, c: 0.191, hue: 22.216 },
    "color-danger-subtle": { l: 0.396, c: 0.141, hue: 25.723 },
    "color-success-default": { l: 0.723, c: 0.219, hue: 149.579 },
    "color-success-subtle": { l: 0.393, c: 0.095, hue: 152.535 },
    "color-warning-default": { l: 0.828, c: 0.189, hue: 84.429 },
    "color-warning-subtle": { l: 0.414, c: 0.112, hue: 45.904 },
  },
  "high-contrast": {
    "color-text-default": { l: 0, c: 0, hue: "brand" },
    "color-text-secondary": { l: 0.21, c: 0.034, hue: "brand" },
    "color-text-muted": { l: 0.373, c: 0.034, hue: "brand" },
    "color-text-inverse": { l: 1, c: 0, hue: "brand" },
    "color-text-danger": { l: 0.444, c: 0.177, hue: 26.899 },
    "color-text-success": { l: 0.448, c: 0.119, hue: 151.328 },
    "color-bg-canvas": { l: 1, c: 0, hue: "brand" },
    "color-bg-surface": { l: 1, c: 0, hue: "brand" },
    "color-bg-subtle": { l: 0.967, c: 0.003, hue: "brand" },
    "color-bg-muted": { l: 0.928, c: 0.006, hue: "brand" },
    "color-bg-inverse": { l: 0, c: 0, hue: "brand" },
    "color-border-default": { l: 0, c: 0, hue: "brand" },
    "color-border-subtle": { l: 0.446, c: 0.03, hue: "brand" },
    "color-border-strong": { l: 0, c: 0, hue: "brand" },
    "color-accent-subtle": { l: 0.932, c: 0.032, hue: "brand" },
    "color-danger-default": { l: 0.505, c: 0.213, hue: 27.518 },
    "color-danger-subtle": { l: 0.936, c: 0.032, hue: 17.717 },
    "color-success-default": { l: 0.527, c: 0.154, hue: 150.069 },
    "color-success-subtle": { l: 0.962, c: 0.044, hue: 156.743 },
    "color-warning-default": { l: 0.473, c: 0.137, hue: 46.201 },
    "color-warning-subtle": { l: 0.962, c: 0.059, hue: 95.617 },
  },
};
