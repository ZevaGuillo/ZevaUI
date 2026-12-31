# ADR-0014: deprecation with an expiry date

Objective: warn a consumer about deprecated components, and let it opt in to failing its CI after the removal date.
Delivery: one PR per part, `stacked-to-main`. Tests: `vitest` per package, `pnpm turbo run lint typecheck test build`.

## Specs

Source: `docs/adrs/0014-deprecacion-con-caducidad.md`.

- S1. `removeIn` is an optional calendar date in the registry's deprecation shape, and reaches the manifest and the MCP server.
- S2. `packages/audit/deprecations.json` holds the policy as `{component, since, announced, removeIn, replacement}`; a gate in this repository's CI keeps it in sync with `registry.ts`.
- S3. The gate rejects an invalid date and a grace window that is too short. Assumption: 90 days, to be confirmed by the user; the ADR asks for a minimum without a number.
- S4. `assert-deprecations.js` intersects the report's `components` with the policy. No `removeIn` or a future date: warning. Past date with `enforce-deprecations: true`: exit 1, naming component, replacement, date and `ds-ref`.
- S5. Workflow input `enforce-deprecations`, `false` by default. A caller that does not set it, and uses nothing deprecated, gets the same run as today.
- S6. README documents the opt-in, pinning `ds-ref`, and that a green run does not prove the app is clean.

## Tasks

- [x] T1 — S1 — `removeIn` in registry, manifest, MCP — inline — branch `feat/deprecation-remove-in`, commit `feat(components): let a deprecation carry a removal date`
- [x] T2 — S2, S3, S4 — policy file, sync gate, enforcement script — inline — branch `feat/deprecation-policy-gate`, commit `feat(audit): check deprecated components against a committed policy`
- [x] T3 — S5, S6 — workflow input and docs; moving the `v1` tag is the user's decision — inline — branch `feat/deprecation-workflow-input`, commit `feat(audit): let a consumer enforce removal dates`

## Log

- **L1** (2026-12-29, user, verbatim): "si dale", answering "¿Lo mergeo y arranco con el ADR-0014 (vencimiento de componentes deprecados)?". The offer described enforcement as "si el consumidor lo activa", which is the ADR's opt-in level.
- **L2** T1: RED in the MCP test (`removeIn` stripped by the schema) and in the components type check. The manifest builder needed no change.
- **L3** T1 checks: 34 of 35 turbo tasks passed; Storybook timed out once on the `Switch` "Small" story under the full parallel load, and passed 915/915 when run alone.
- **L4** (2026-12-29, user, verbatim): "sigue,, pero no lo veas", interrupting the review of T1. Read as: skip that review and continue. Review of #145 declined; T2 started, stacked on T1.
- **L5** T2: `announced` added because `since` is a version, so the ADR's grace window could not be measured. RED on the missing modules; GREEN 197 audit tests. The gate exits 0 on the real files and 1 with a planted unknown component.
- **L6** T2 is committed but its PR waits for #145: CI only runs on pull requests that target `main`, and opening it now would mix both diffs. All 35 turbo tasks, both root gates and the audit gate pass.
- **L7** (2026-12-30, user, verbatim): "si dale", to merging #145, opening the T2 PR (#146), starting T3, and keeping the 90-day window. S3's assumption is settled.
- **L8** T3: the workflow and `ds-ref` can be different revisions, so the step tolerates a checkout without the script. The tests run the step's own shell text.
- **L9** Independent verification of S1-S6 at the end of T3: no blockers. Two advisories fixed: the README example used `@v1`, which has no such input, and the summary labelled a check that could not run as a deprecated component. Left as is: a misspelled policy entry whose date already passed is accepted, and nothing detects an entry deleted after its component is gone.
