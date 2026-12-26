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
- [x] T3 — S5 — import and export JSON — inline — commit `feat(theme-editor): import and export themes as JSON`
- [x] T4 — S3 — overlays inside the preview — inline — commit `feat(theme-editor): open overlays inside the themed preview`
- [x] T5 — S6 — usage report from CI, without registry submission or deploy — inline — commit `ci: report the theme editor's design-system usage`

## Log

- **L1** (2026-12-25, user, verbatim): "completemos las features". (2026-12-26, on starting this ADR): "si dale".
- **L2** T1 evidence: RED on the missing module; GREEN 5/5. In Chromium the variables re-theme the preview and leave the page alone, 375px has no overflow and the console is clean.
- **L3** Found by axe in T1: `proposeTheme` stops exactly on the floor, and 8-bit rendering lands at 4.49. Fixed separately in `@zevaui/constraints`.
- **L4** (2026-12-26, user, verbatim): "si dale", to merging #134 and #135 and starting T2.
- **L5** T2 evidence: RED 12 in constraints and 6 in the app; GREEN 124 and 11. `toHex` matches what Chromium paints within one 8-bit step over 661 colors. axe finds nothing on the initial page.
- **L6** (2026-12-26, user, verbatim): "si dale", to merging #136 and #137 and starting T3.
- **L7** T3 evidence: RED 17, GREEN 28. In Chromium, a copied theme imports back to the same preview and the download holds the same JSON; axe finds nothing after an import or a refused one, and 375px has no overflow. Import also reads the output of `propose_theme`, which nests the theme, because the ADR asks for that loop.
- **L8** (2026-12-26, user, verbatim): "si dale", to merging #138 and starting T4.
- **L9** T4 evidence: RED 3 (overlay outside the themed element), GREEN 32. In Chromium, at 1280 and 375px with a dark theme, the dialog, menu and select show the theme's colors, sit next to their trigger, return focus on Escape and give axe nothing. `react-aria` is pinned to the version `react-aria-components` depends on, because the provider needs one shared context.
- **L10** (2026-12-26, user, verbatim): "si dale", to merging #139 and doing T5 with the report generated in CI, neither sent to the registry nor deployed to Vercel for now.
- **L11** T5 evidence: no RED, a workflow job has no local runner. The scanner on a clean export of the repo, as CI runs it, lists the 12 components the app imports and gives `workspace:*` as the version. The tenant-name gate passes with the app's id added. The job itself is proven by the PR's own run.
