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

- [x] T1 — S1, S2 — `list_components` + `get_component`, README and ADR notes — inline — commit `feat(mcp): serve component metadata from the built manifest`
- [ ] T2 — S3, S4 — sRGB to OKLCH inverse and `oklch()` serialization in constraints — inline
- [ ] T3 — S3, S4, S5, S6 — `proposeTheme` in constraints — inline
- [ ] T4 — S3, S6 — MCP tool `propose_theme` — inline
- [ ] T5 — close the ADR-0003 relationship and mark ADR-0020 accepted and implemented — inline

## Log

- **L1** (2026-12-25, user, verbatim): "oke. que adr estan pendientes? features nuevas nomas dejamos de lado de moento refactro o otras cosas. completemos las features"
- **L2** Decision: ADR-0020 goes first; its deferral condition is already met and T1 is self-contained.
- **L3** T1 evidence: RED 31 failing in `server.test.ts`; GREEN 56/56 in `packages/mcp`. Full `lint typecheck test build size` 32/32, `audit:gate` and tenant-name gate pass. The packed tarball, installed outside the monorepo, answered both tools with nothing on stderr (`node_modules` 100 MB, because of the components peers). Not run locally: the visual, a11y and size gates.
- **L4** Next: T2.
- **L5** (2026-12-25, user, verbatim): "sí, pushea y abre el PR, uno por parte". Chain strategy: `stacked-to-main`, one PR per task. Native review of T1 (tier medium): declined by the user for that candidate.
