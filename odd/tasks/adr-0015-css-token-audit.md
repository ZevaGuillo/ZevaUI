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
- [ ] T2 — S3 — token scanner, `scan-css.js`, walker — inline
- [ ] T3 — S4 — `audit-usage`/`build-report` wiring, manifest cross-check, gate fixtures — inline — blocked until T1 and migration 0002 are live in production (S5)
- [ ] T4 — S6 — Panel — inline

## Log

- **L1** (2026-12-25, user, verbatim): "completemos las features". (2026-12-26, to merging #140 and starting this ADR, with the migration written and tested locally and production untouched): "si dale".
- **L2** T1 evidence: RED 3 in audit, 6 in the dashboard plus the missing migration file; GREEN after. Against an embedded Postgres (PGlite) through the real runner: 0002 applies over 0000 and 0001 with a stored row, a second run applies nothing, the old row reads `null`, the previous code's insert still works, and the values and the empty list round-trip. The new queries fail before 0002 (`column "tokens" does not exist`), hence the order in S5.
- **L3** For T2: the scanner must drop names the validator refuses (over 64 chars) and match underscores, or one odd reference loses the whole report.
