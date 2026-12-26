# ADR-0020: MCP component discovery and `propose_theme`

Branch: `feat/mcp-component-discovery` (T1). Delivery: `ask-on-risk`. Runner: `pnpm turbo run lint typecheck test build`.
Source of truth for the design: `docs/adrs/0020-mcp-revisitado-y-propose-theme.md`.

## Specs

- **S1** (P1): `list_components` returns "name + resumen"; `get_component` returns "metadata completa", both read from `@zevaui/components/components.manifest.json` through a workspace dependency. The manifest is never copied into the MCP package.
- **S2** (P1): the manifest's `generated` timestamp is excluded from any golden test.
- **S3** (P2): `proposeTheme()` lives in `@zevaui/constraints`; the MCP package only registers the tool. Color primitives do not become public API.
- **S4** (P3): the brand color enters accent intact; constrained foregrounds are solved by binary search over L, backgrounds first, deterministically.
- **S5** (P4): "nunca ajustar el hue en silencio" — an unreachable floor reports `adjustments[]`/`warnings[]`, or fails under `strict`.
- **S6** (P5): output is `{ theme, validation, adjustments, warnings }`, self-validated before returning, color tokens only.

## Tasks

- [x] T1 — S1, S2 — `list_components` + `get_component`, README and ADR notes — inline — commit `feat(mcp): serve component metadata from the built manifest` — PR #129, merged as 0b0ac22
- [x] T2 — S3, S4 — sRGB to OKLCH inverse and `oklch()` serialization in constraints — inline — PR #130, merged as 0290fac
- [x] T3 — S3, S4, S5, S6 — `proposeTheme` in constraints — inline — PR #132, merged as ed41d54
- [x] T4 — S3, S6 — MCP tool `propose_theme` — inline — commit `feat(mcp): propose a theme from a brand color`
- [x] T5 — close the ADR-0003 relationship and mark ADR-0020 accepted and implemented — inline — same commit as T4, which it documents

## Log

- **L1** (2026-12-25, user, verbatim): "oke. que adr estan pendientes? features nuevas nomas dejamos de lado de moento refactro o otras cosas. completemos las features"
- **L2** Decision: ADR-0020 goes first; its deferral condition is already met and T1 is self-contained.
- **L3** T1 evidence: RED 31 failing in `server.test.ts`; GREEN 56/56 in `packages/mcp`. Full `lint typecheck test build size` 32/32, `audit:gate` and tenant-name gate pass. The packed tarball, installed outside the monorepo, answered both tools with nothing on stderr (`node_modules` 100 MB, because of the components peers). Not run locally: the visual, a11y and size gates.
- **L4** Next: T2.
- **L5** (2026-12-25, user, verbatim): "sí, pushea y abre el PR, uno por parte". Chain strategy: `stacked-to-main`, one PR per task. Native review of T1 (tier medium): declined by the user for that candidate.
- **L6** T2 evidence: 80/80 in `packages/constraints`; CI green. Five decimals because four moved 404 of 636,056 colors. Native review declined by the user for that candidate.
- **L7** T3 evidence: RED on the missing module and the export list; GREEN 110/110. Ad hoc sweep of 1,536 brand and theme combinations: 0 validation failures, at most 0.007 degrees of hue shift, at most 0.0003 over the floor. Five deliberate breakages were each caught. 921 of the 1,536 carry a warning about an uncovered pair.
- **L8** Finding, not acted on: `calendar.recipe.ts` says the contract validates `text-inverse` on `accent-default`. It does not; the declared pair is `text-inverse` on `bg-inverse`.
- **L9** T4 evidence: RED 7 failing in `server.test.ts`; GREEN 62/62 in `packages/mcp`. ADR-0020 has no tasks left.
