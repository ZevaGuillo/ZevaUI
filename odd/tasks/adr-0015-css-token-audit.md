# ADR-0015: CSS token audit

First branch: `feat/registry-token-usage`. Delivery: `ask-on-risk`, chain strategy `stacked-to-main`. Runner: `pnpm turbo run lint typecheck test build`.
Source of truth for the design: `docs/adrs/0015-auditoria-de-tokens-css.md`.

## Specs

- **S1** (P2): optional `tokens` field in the report, "omit-when-absent", with "tri-estado NULL/vacío/valores".
- **S2** (P3): migration 0002, nullable `tokens text[]` plus `CREATE OR REPLACE VIEW report_latest` with the column last; `schemaVersion` "`3` = shape con tokens".
- **S3**: scan the consumer's `.css`/`.tsx` for `var(--zui-*)`; comments are the only real false positive, dynamic names are accepted false negatives.
- **S4** (P1): cross-check against the installed `tokens.manifest.json`, "local y sin red"; missing or corrupt manifest is `null`, never an error.
- **S5** (P2): "Orden de despliegue obligatorio: esquema+registro primero, emisión después."
- **S6** (P3): Panel shows token usage; `export:registry` carries the field.

## Tasks

- [x] T1 — S1, S2, S5, export half of S6 — validator, migration, ingestion, API — inline — commit `feat(dashboard): store the design tokens a report references`
- [x] T2 — S3 — token scanner, `scan-css.js`, walker — inline — branch `feat/audit-token-scanner`, commit `feat(audit): find the design tokens a consumer references`
- [x] T3 — S4 — `audit-usage`/`build-report` wiring, manifest cross-check, gate fixtures — inline — branch `feat/audit-report-tokens`, commit `feat(audit): report the design tokens a consumer uses`
- [x] T4 — S6 — Panel `/tokens`, compared with the current manifest — inline — branch `feat/panel-token-usage`, commit `feat(dashboard): show the design tokens each app uses`

## Log

- **L1** (2026-12-25, user, verbatim): "completemos las features". (2026-12-26, to merging #140 and starting this ADR, with the migration written and tested locally and production untouched): "si dale".
- **L2** T1 evidence: RED 3 in audit, 6 in the dashboard plus the missing migration file; GREEN after. Against an embedded Postgres (PGlite) through the real runner: 0002 applies over 0000 and 0001 with a stored row, a second run applies nothing, the old row reads `null`, the previous code's insert still works, and the values and the empty list round-trip. The new queries fail before 0002 (`column "tokens" does not exist`), hence the order in S5.
- **L3** For T2: the scanner must drop names the validator refuses (over 64 chars) and match underscores, or one odd reference loses the whole report.
- **L4** (2026-12-29) The user applied migration 0002 to production and asked: "ya corrí la migración, mergea el #141". Merged as `6138055`; the production API returns `tokens: null` for the stored row, so S5 is met and T3 is unblocked. Then: "si dale, arranca con la parte 2".
- **L5** T2 evidence: RED on the missing module and 2 walker tests; GREEN 167 audit tests, gate fixtures unchanged. Differential run over 754 real files: `blankSource` and `scanSource` identical to `main`. Against a plain search over the repo, the only name not reported is inside a comment.
- **L6** For T3: `walkAndScan` returns `tokenRefs` distinct but unsorted; sort it, and decide what to do above the validator's 500 entries, which would lose the whole report. Stylesheets now count toward the 20 000-file cap and the skipped count.
- **L7** T2 native assessment: medium, review not due (`under_budget`).
- **L8** (2026-12-29, user, verbatim, to merging #142 and starting part 3): "si dale". Merged as `be8bbd1`.
- **L9** T3 evidence: RED 12 tests; GREEN 175 audit tests and three gate scenarios. Over 500 names the key is omitted, with a message. Unknown names go to the step summary only, since the registry refuses unknown keys.
- **L10** The reusable workflow installs nothing, so the S4 cross-check always answers "not checked" there. For T4: decide whether the Panel compares stored tokens with the current manifest, which would catch renames without an install.
- **L11** T3 native assessment: high (the workflow comment edit counts as shell source), so an independent verifier runs on this unit.
- **L12** T3 independent verification: no blockers. One correction batch: a manifest entry without `cssVar` now means "not checked" instead of accusing real tokens, plus two wording fixes.
- **L13** (2026-12-29, user, verbatim): "si dale, mergea el #143 y haz la parte 4". Merged as `b045410`. This settles L10: the Panel compares stored tokens with the current manifest.
- **L14** T4 evidence: RED on the missing module; GREEN 230 dashboard tests. Served against a throwaway local Postgres with the real migrations: the four cases (missing, clean, none, not reported) render, no console errors, no horizontal overflow at 390 px, other screens still answer 200.
