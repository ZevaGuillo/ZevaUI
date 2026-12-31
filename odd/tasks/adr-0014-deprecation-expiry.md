# ADR-0014: deprecation with an expiry date

Objective: warn a consumer about deprecated components, and let it opt in to failing its CI after the removal date.
Delivery: one PR per part, `stacked-to-main`. Tests: `vitest` per package, `pnpm turbo run lint typecheck test build`.

## Specs

Source: `docs/adrs/0014-deprecacion-con-caducidad.md`.

- S1. `removeIn` is an optional calendar date in the registry's deprecation shape, and reaches the manifest and the MCP server.
- S2. `packages/audit/deprecations.json` holds the policy as `{component, since, removeIn, replacement}`; a gate in this repository's CI keeps it in sync with `registry.ts`.
- S3. The gate rejects an invalid date and a grace window that is too short. Assumption: 90 days, to be confirmed by the user; the ADR asks for a minimum without a number.
- S4. `assert-deprecations.js` intersects the report's `components` with the policy. No `removeIn` or a future date: warning. Past date with `enforce-deprecations: true`: exit 1, naming component, replacement, date and `ds-ref`.
- S5. Workflow input `enforce-deprecations`, `false` by default. A caller that does not set it, and uses nothing deprecated, gets the same run as today.
- S6. README documents the opt-in, pinning `ds-ref`, and that a green run does not prove the app is clean.

## Tasks

- [x] T1 — S1 — `removeIn` in registry, manifest, MCP — inline — branch `feat/deprecation-remove-in`, commit `feat(components): let a deprecation carry a removal date`
- [ ] T2 — S2, S3, S4 — policy file, sync gate, enforcement script — inline
- [ ] T3 — S5, S6 — workflow input and docs; moving the `v1` tag is the user's decision — inline

## Log

- **L1** (2026-12-29, user, verbatim): "si dale", answering "¿Lo mergeo y arranco con el ADR-0014 (vencimiento de componentes deprecados)?". The offer described enforcement as "si el consumidor lo activa", which is the ADR's opt-in level.
- **L2** T1: RED in the MCP test (`removeIn` stripped by the schema) and in the components type check. The manifest builder needed no change.
- **L3** T1 checks: 34 of 35 turbo tasks passed; Storybook timed out once on the `Switch` "Small" story under the full parallel load, and passed 915/915 when run alone.
