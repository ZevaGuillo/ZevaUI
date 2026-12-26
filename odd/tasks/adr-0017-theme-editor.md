# ADR-0017: theme editor

First branch: `feat/theme-editor-scaffold`. Delivery: `ask-on-risk`, chain strategy `stacked-to-main`. Runner: `pnpm turbo run lint typecheck test build`.
Source of truth for the design: `docs/adrs/0017-theme-editor-como-consumidor.md`.

## Specs

- **S1** (P1, P2): `apps/theme-editor` in the monorepo, "SPA client-side pura, sin backend", Vite + React.
- **S2** (P3): "Cero persistencia server-side, cero noción de tenant, cero auth. Export a JSON/clipboard es el tope (localStorage de borrador aceptable)."
- **S3**: live preview with real components, themed by injecting `--zui-color-*`.
- **S4**: color pickers per token, grouped by role, with `validateTheme` rejecting in real time and showing the exact pair and ratio.
- **S5**: import and export in the `{theme, colors}` shape `validate_theme` accepts; export disabled when `!pass`.
- **S6** (P4): the app reports to the registry through the reusable workflow.

## Tasks

- [x] T1 — S1, S2, S3 — app, brand color to theme, preview, report — inline — commit `feat(theme-editor): derive and preview a theme from a brand color`
- [x] T2 — S4 — edit individual tokens, violations panel — inline — commit `feat(theme-editor): edit single colors with live contrast checks`
- [ ] T3 — S5 — import and export JSON — inline
- [ ] T4 — S3 — overlays inside the preview — inline
- [ ] T5 — S6 — registry report and deploy (deploy needs the user's Vercel decision) — inline

## Log

- **L1** (2026-12-25, user, verbatim): "completemos las features". (2026-12-26, on starting this ADR): "si dale".
- **L2** T1 evidence: RED on the missing module; GREEN 5/5. In Chromium the variables re-theme the preview and leave the page alone, 375px has no overflow and the console is clean.
- **L3** Found by axe in T1: `proposeTheme` stops exactly on the floor, and 8-bit rendering lands at 4.49. Fixed separately in `@zevaui/constraints`.
- **L4** (2026-12-26, user, verbatim): "si dale", to merging #134 and #135 and starting T2.
- **L5** T2 evidence: RED 12 in constraints and 6 in the app; GREEN 124 and 11. `toHex` matches what Chromium paints within one 8-bit step over 661 colors. axe finds nothing on the initial page.
